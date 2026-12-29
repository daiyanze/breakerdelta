import { Database as SQLite } from "bun:sqlite";
import { expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { changeSettings } from "../apps/pipeline/src/core/settings.ts";
import { migrate } from "../apps/pipeline/src/local/migrate.ts";
import { LAUNCH_GROUPS } from "../apps/pipeline/src/sources/launch-groups.ts";
import { sqliteDatabase } from "../packages/db/src/bun/index.ts";
import { drizzleOver } from "../packages/db/src/index.ts";
import { readContractChecks } from "../packages/fixtures/src/contract.ts";
import { createDatabaseReadQueries } from "../packages/queries/src/index.ts";

const root = join(import.meta.dir, "..");
const NOTES = ["Fixture data.", "示例数据。", "サンプルデータです。"];

function minutesIn(timeZone: string): number {
  const [h, m] = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(new Date())
    .split(":")
    .map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function dayZone(): string {
  const zones = ["Asia/Tokyo", "America/Los_Angeles"];
  const tz = zones.find((z) => minutesIn(z) >= 3 * 60 && minutesIn(z) < 21 * 60);
  if (tz === undefined) throw new Error("neither zone is between 03:00 and 20:59");
  return tz;
}

async function urls(stdout: ReadableStream<Uint8Array>) {
  const decoder = new TextDecoder();
  const reader = stdout.getReader();
  let out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) throw new Error("the launcher printed no start line");
    out += decoder.decode(value, { stream: true });
    const m = /\[local\] pipeline (http:\/\/\S+?), site (http:\/\/\S+?),/.exec(out);
    if (m?.[1] && m[2]) {
      (async () => {
        while (!(await reader.read()).done);
      })().catch(() => {});
      return { pipeline: m[1], site: m[2] };
    }
  }
}

test("the launcher's site shows the first run from content.db, and reads its settings per request", async () => {
  const timeZone = dayZone();
  const dataDir = mkdtempSync(join(tmpdir(), "bd-local-site-"));
  const file = join(dataDir, "content.db");
  {
    const sqlite = new SQLite(file, { create: true });
    migrate(sqlite);
    await changeSettings(drizzleOver(sqliteDatabase(sqlite)), Date.now(), {
      timeZone,
    });
    sqlite.close();
  }
  const env: Record<string, string | undefined> = {
    ...process.env,
    BD_PORT: "0",
    BD_WEB_PORT: "0",
    BD_DATA_DIR: dataDir,
    BD_TICK_SECONDS: "3600",
    BD_SETUP: "skip",
    BD_SOURCES: "fixtures",
    MODEL_DRIVER: "fake",
  };
  delete env.READ_SOURCE;
  delete env.FIXTURE_SET;
  const proc = Bun.spawn([process.execPath, join(root, "apps", "local", "start.ts")], {
    cwd: root,
    env,
    stdout: "pipe",
    stderr: "inherit",
  });
  try {
    const at = await Promise.race([
      urls(proc.stdout),
      Bun.sleep(60_000).then(() => {
        throw new Error("the launcher did not start in 60 s");
      }),
    ]);
    let status: string | null = null;
    for (let i = 0; i < 90 && status === null; i++) {
      const health = (await fetch(`${at.pipeline}/health`)
        .then((r) => r.json())
        .catch(() => null)) as { lastRun: { status: string } | null } | null;
      if (health?.lastRun && health.lastRun.status !== "running") status = health.lastRun.status;
      else await Bun.sleep(1000);
    }
    expect(status).toBe("done");

    const get = (path: string) =>
      fetch(`${at.site}${path}`, { headers: { "accept-language": "en" } });
    const front = await get("/");
    expect(front.status).toBe(200);
    const html = await front.text();
    expect(html).not.toContain("2.0 scaffold");
    for (const note of NOTES) expect(html).not.toContain(note);
    for (const path of ["/zh/", "/ja/"]) {
      const res = await get(path);
      expect(res.status).toBe(200);
      const body = await res.text();
      for (const note of NOTES) expect(body).not.toContain(note);
    }

    const reading = new SQLite(file, { readonly: true });
    try {
      const ids = (sql: string) =>
        reading
          .query(sql)
          .values()
          .map(([v]) => String(v));
      const up = ids("SELECT slug FROM topics WHERE state = 'up'").sort();
      const linked = [
        ...new Set([...html.matchAll(/href="\/topic\/([^"/?#]+)"/g)].map((m) => m[1] as string)),
      ].sort();
      expect(up.length).toBeGreaterThan(0);
      expect(linked).toEqual(up);
      for (const slug of linked) expect((await get(`/topic/${slug}`)).status).toBe(200);

      const q = createDatabaseReadQueries({
        db: sqliteDatabase(reading),
        clock: { now: () => Date.now() },
        writerOutsideSettings: true,
      });
      const slugs = ids("SELECT slug FROM topics WHERE state <> 'echo'");
      const meta = await q.siteMeta();
      const probes = {
        editionDays: 7,
        slots: ids("SELECT slot FROM runs WHERE status = 'done'"),
        days: [new Date().toLocaleDateString("sv-SE", { timeZone: meta.timeZone })],
        slugs,
        groupIds: ids("SELECT id FROM source_groups"),
        queries: ["a"],
        shareCards: slugs.flatMap((slug) =>
          (["en", "zh", "ja"] as const).map((lang) => ({ kind: "topic" as const, slug, lang })),
        ),
      };
      for (const check of readContractChecks(q, probes)) {
        const value = await check.run();
        expect(check.schema.parse(value)).toEqual(value);
      }
      const list = await q.sources();
      expect(list.groups.map((g) => [g.id, g.name]).sort()).toEqual(
        LAUNCH_GROUPS.map((g) => [g.id, g.name]).sort(),
      );
      for (const g of LAUNCH_GROUPS) expect(await q.source(g.id)).not.toBeNull();
    } finally {
      reading.close();
    }

    const writer = new SQLite(file);
    try {
      writer.exec("PRAGMA busy_timeout = 10000");
      const db = drizzleOver(sqliteDatabase(writer));
      await changeSettings(db, Date.now(), { siteName: "Local Site Check" });
      const titled = await (await get("/")).text();
      expect(titled.match(/<title>([^<]*)<\/title>/)?.[1]).toContain("Local Site Check");
    } finally {
      writer.close();
    }
  } finally {
    proc.kill("SIGINT");
    await Promise.race([proc.exited, Bun.sleep(15_000)]);
    if (proc.exitCode === null) proc.kill("SIGKILL");
    rmSync(dataDir, { recursive: true, force: true });
  }
}, 180_000);
