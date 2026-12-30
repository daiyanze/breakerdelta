import { Database as SQLite } from "bun:sqlite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { STEP_NAMES } from "../apps/pipeline/src/core/steps.ts";

export const FULL_RUN_TABLES = ["echoes", "topics", "wave_points", "events"] as const;
export type FullRunTable = (typeof FULL_RUN_TABLES)[number];

export interface FullRunOptions {
  command: string[];
  cwd: string;
  env?: Record<string, string>;
  timeoutSeconds?: number;
}

export interface FullRunResult {
  status: string | null;
  steps: { step: string; status: string }[];
  counts: Record<FullRunTable, number>;
  events: Record<string, number>;
  front: { status: number; placeholder: boolean } | null;
}

const PLACEHOLDER_MARK = 'id="band-scaffold"';

interface Health {
  ok: boolean;
  lastRun: { slot: string; status: string } | null;
}

async function stop(proc: ReturnType<typeof Bun.spawn>) {
  if (process.platform === "win32") {
    await Bun.spawn(["taskkill", "/pid", String(proc.pid), "/T", "/F"]).exited;
  } else {
    proc.kill("SIGINT");
  }
  await Promise.race([proc.exited, Bun.sleep(15_000)]);
}

interface Urls {
  pipeline: string;
  site: string;
}

async function launcherUrls(stdout: ReadableStream<Uint8Array>, output: string[]) {
  const decoder = new TextDecoder();
  let resolveUrl: (urls: Urls | null) => void = () => {};
  const url = new Promise<Urls | null>((r) => {
    resolveUrl = r;
  });
  (async () => {
    let buffered = "";
    for await (const chunk of stdout) {
      buffered += decoder.decode(chunk, { stream: true });
      const match = /\[local\] pipeline (http:\/\/\S+?), site (http:\/\/\S+?),/.exec(buffered);
      if (match?.[1] && match[2]) resolveUrl({ pipeline: match[1], site: match[2] });
    }
    output.push(buffered);
    resolveUrl(null);
  })();
  return url;
}

export async function fullRun(options: FullRunOptions): Promise<FullRunResult> {
  const timeout = options.timeoutSeconds ?? 120;
  const dataDir = mkdtempSync(join(tmpdir(), "bd-full-run-"));
  const output: string[] = [];
  const proc = Bun.spawn(options.command, {
    cwd: options.cwd,
    env: {
      ...process.env,
      ...options.env,
      BD_PORT: "0",
      BD_WEB_PORT: "0",
      BD_DATA_DIR: dataDir,
      BD_TICK_SECONDS: "3600",
      BD_SETUP: "skip",
      BD_SOURCES: "fixtures",
      MODEL_DRIVER: "fake",
    },
    stdout: "pipe",
    stderr: "inherit",
  });
  let status: string | null = null;
  let front: FullRunResult["front"] = null;
  try {
    const urls = await Promise.race([
      launcherUrls(proc.stdout, output),
      Bun.sleep(timeout * 1000).then(() => null),
    ]);
    if (urls === null) throw new Error(`the launcher printed no URLs: ${output.join("")}`);
    for (let i = 0; i < timeout && status === null; i++) {
      const health = (await fetch(`${urls.pipeline}/health`)
        .then((r) => r.json())
        .catch(() => null)) as Health | null;
      const run = health?.lastRun;
      if (run && run.status !== "running") status = run.status;
      else await Bun.sleep(1000);
    }
    const res = await fetch(`${urls.site}/`, { headers: { "accept-language": "en" } }).catch(
      () => null,
    );
    if (res)
      front = { status: res.status, placeholder: (await res.text()).includes(PLACEHOLDER_MARK) };
  } finally {
    await stop(proc);
  }

  const db = new SQLite(join(dataDir, "content.db"), { readonly: true });
  try {
    const count = (table: FullRunTable) =>
      (db.query(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
    const counts = Object.fromEntries(FULL_RUN_TABLES.map((t) => [t, count(t)])) as Record<
      FullRunTable,
      number
    >;
    const steps = db
      .query("SELECT step, status FROM run_steps ORDER BY rowid")
      .all() as FullRunResult["steps"];
    const events = Object.fromEntries(
      (
        db.query("SELECT type, COUNT(*) AS n FROM events GROUP BY type").all() as {
          type: string;
          n: number;
        }[]
      ).map((r) => [r.type, r.n]),
    );
    return { status, steps, counts, events, front };
  } finally {
    db.close();
    try {
      rmSync(dataDir, { recursive: true, force: true });
    } catch {}
  }
}

export function fullRunProblem(result: FullRunResult): string | null {
  if (result.status !== "done") return `run status ${result.status ?? "none"}, not done`;
  const notDone = result.steps.filter((s) => s.status !== "done");
  if (result.steps.length === 0 || notDone.length > 0) {
    return `steps not done: ${JSON.stringify(result.steps)}`;
  }
  const ran = result.steps.map((s) => s.step).join(",");
  if (ran !== STEP_NAMES.join(",")) return `steps ran ${ran}, not ${STEP_NAMES.join(",")}`;
  const empty = FULL_RUN_TABLES.filter((t) => result.counts[t] === 0);
  if (empty.length > 0) return `no rows in ${empty.join(", ")}`;
  if (result.front === null) return "the site's front page was not fetched";
  if (result.front.status !== 200) return `the site's front page is ${result.front.status}`;
  if (result.front.placeholder) return "the site's front page is the placeholder, not the run";
  return null;
}
