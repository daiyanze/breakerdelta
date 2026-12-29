import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO_URL = "https://github.com/daiyanze/breakerdelta.git";
const TIMEOUT_MS = 180_000;

export function quickstartCommands(text: string): string[] {
  const readme = text.replaceAll("\r\n", "\n");
  const at = readme.indexOf("## Quickstart");
  if (at === -1) throw new Error("README.md has no Quickstart section");
  const block = /```sh\n([\s\S]*?)```/.exec(readme.slice(at));
  if (!block?.[1]) throw new Error("the Quickstart has no sh block");
  return block[1]
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#"));
}

export function quickstartSite(readme: string): string {
  const m = /Open (http:\/\/127\.0\.0\.1:\d+)/.exec(readme.slice(readme.indexOf("## Quickstart")));
  if (!m?.[1]) throw new Error("the Quickstart names no address to open");
  return m[1];
}

export function asRun(line: string, bunInstalled: boolean): string | null {
  if (/skip if Bun is installed/.test(line) && bunInstalled) return null;
  return line;
}

export function cloneFrom(checkout: string): Record<string, string> {
  return {
    GIT_CONFIG_COUNT: "1",
    GIT_CONFIG_KEY_0: `url.${checkout.replaceAll("\\", "/")}.insteadOf`,
    GIT_CONFIG_VALUE_0: REPO_URL,
  };
}

const bunInstalled = () => spawnSync("bun", ["--version"], { stdio: "ignore" }).status === 0;

async function waitFor<T>(what: string, probe: () => Promise<T | null>): Promise<T> {
  const until = Date.now() + TIMEOUT_MS;
  while (Date.now() < until) {
    const value = await probe().catch(() => null);
    if (value !== null) return value;
    await Bun.sleep(1000);
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function main(): Promise<number> {
  const readme = readFileSync(join(ROOT, "README.md"), "utf8");
  const commands = quickstartCommands(readme);
  const site = quickstartSite(readme);
  const pipeline = site.replace(/:(\d+)$/, (_, port) => `:${Number(port) - 1}`);
  const installed = bunInstalled();
  const lines = commands.map((c) => asRun(c, installed));
  const setup = lines.slice(0, -1).filter((l): l is string => l !== null);
  const start = lines.at(-1);
  if (!start) throw new Error("the Quickstart's last line starts nothing");

  const work = mkdtempSync(join(tmpdir(), "bd-quickstart-"));
  const env = {
    ...process.env,
    ...cloneFrom(ROOT),
    BD_DATA_DIR: join(work, "data"),
    BD_SOURCES: process.env.BD_SOURCES ?? "fixtures",
    MODEL_DRIVER: process.env.MODEL_DRIVER ?? "fake",
    BD_SETUP: process.env.BD_SETUP ?? "skip",
  };
  let proc: ReturnType<typeof spawn> | null = null;
  try {
    for (const line of setup) console.log(`[quickstart] $ ${line}`);
    const ran = spawnSync("bash", ["-e", "-c", `${setup.join("\n")}\npwd`], {
      cwd: work,
      env,
      stdio: ["ignore", "pipe", "inherit"],
      encoding: "utf8",
    });
    if (ran.status !== 0) throw new Error(`a setup line failed (exit ${ran.status})`);
    const cwd = ran.stdout.trim().split("\n").at(-1) ?? work;
    console.log(`[quickstart] $ ${start}`);
    proc = spawn("bash", ["-c", `cd ${JSON.stringify(cwd)} && exec ${start}`], {
      cwd: work,
      env,
      stdio: "inherit",
    });
    const exited = new Promise<never>((_, reject) =>
      proc?.on("exit", (code) => reject(new Error(`\`${start}\` exited ${code}`))),
    );
    const run = await Promise.race([
      exited,
      waitFor("the first run", async () => {
        const health = (await (await fetch(`${pipeline}/health`)).json()) as {
          lastRun: { slot: string; status: string } | null;
        };
        const last = health.lastRun;
        return last && last.status !== "running" ? last : null;
      }),
    ]);
    if (run.status !== "done") throw new Error(`the first run ended ${run.status}`);
    const front = await Promise.race([
      exited,
      waitFor(site, async () => {
        const res = await fetch(`${site}/`, { headers: { "accept-language": "en" } });
        return res.status === 200 ? res.status : null;
      }),
    ]);
    console.log(`[quickstart] ok: run ${run.slot} done, ${site} answered ${front}`);
    return 0;
  } catch (err) {
    console.error(`[quickstart] failed: ${err instanceof Error ? err.message : String(err)}`);
    return 1;
  } finally {
    if (proc?.pid !== undefined && proc.exitCode === null) {
      if (process.platform === "win32") {
        spawnSync("taskkill", ["/pid", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
      } else {
        proc.kill("SIGINT");
      }
      await Promise.race([new Promise((r) => proc?.on("exit", r)), Bun.sleep(15_000)]);
    }
    try {
      rmSync(work, { recursive: true, force: true });
    } catch {}
  }
}

if (import.meta.main) process.exit(await main());
