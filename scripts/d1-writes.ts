import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { convertV4MiniflareOptions, Miniflare } from "miniflare";
import { createPipeline, pipelineConfig } from "../apps/pipeline/src/core/app.ts";
import { fixtureFetch } from "../apps/pipeline/src/core/fixture-sources.ts";
import { readFixture } from "../apps/pipeline/src/local/server.ts";
import { SettingsSchema } from "../packages/contracts/src/index.ts";
import { d1Database } from "../packages/db/src/d1/index.ts";
import type { Blobs } from "../packages/ports/src/index.ts";

const root = join(import.meta.dir, "..");

function statements(sql: string): string[] {
  return sql
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n")
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

function memoryBlobs(): Blobs {
  const store = new Map<string, Uint8Array>();
  return {
    async get(key) {
      return store.get(key) ?? null;
    },
    async put(key, body) {
      store.set(key, typeof body === "string" ? new TextEncoder().encode(body) : body);
    },
    async delete(key) {
      store.delete(key);
    },
    async list(prefix) {
      return [...store.keys()].filter((k) => k.startsWith(prefix)).sort();
    },
  };
}

export interface WritesReport {
  steps: Record<string, number>;
  runs: { slot: string; rowsWritten: number }[];
  total: number;
}

export async function measureWrites(runs: number, intervalMinutes: number): Promise<WritesReport> {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules: true,
      script: "export default { fetch() { return new Response(null, { status: 404 }); } };",
      d1Databases: ["DB"],
    } as never),
  );
  try {
    const d1 = await mf.getD1Database("DB");
    const migrations = join(root, "packages", "db", "migrations");
    for (const file of readdirSync(migrations)
      .filter((f) => f.endsWith(".sql"))
      .sort()) {
      for (const sql of statements(readFileSync(join(migrations, file), "utf8"))) {
        await d1.prepare(sql).run();
      }
    }
    await d1
      .prepare("INSERT INTO settings (id, json, updated_at) VALUES (1, ?1, 0)")
      .bind(JSON.stringify(SettingsSchema.parse({ runIntervalMinutes: intervalMinutes })))
      .run();

    let now = Date.UTC(2026, 10, 20, 5, 7);
    const clock = { now: () => now };
    const pipeline = createPipeline(
      {
        db: d1Database(d1),
        clock,
        blobs: memoryBlobs(),
        fetch: fixtureFetch(readFixture, clock.now),
      },
      pipelineConfig({ MODEL_DRIVER: "fake" }),
    );
    for (let i = 0; i < runs; i++) {
      const tick = await pipeline.tick();
      if (tick.status !== "done") throw new Error(`run ${tick.slot}: ${tick.reason ?? "not run"}`);
      now += intervalMinutes * 60_000;
    }

    const rows = (
      await d1
        .prepare("SELECT step, rows_written AS n FROM run_steps")
        .all<{ step: string; n: number | null }>()
    ).results;
    const steps: Record<string, number> = {};
    for (const { step, n } of rows) steps[step] = (steps[step] ?? 0) + (n ?? 0);
    const perRun = (
      await d1
        .prepare("SELECT slot, rows_written AS rowsWritten FROM runs ORDER BY slot")
        .all<{ slot: string; rowsWritten: number | null }>()
    ).results.map((r) => ({ slot: r.slot, rowsWritten: r.rowsWritten ?? 0 }));
    return { steps, runs: perRun, total: perRun.reduce((sum, r) => sum + r.rowsWritten, 0) };
  } finally {
    await mf.dispose();
  }
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: {
      runs: { type: "string", default: "24" },
      interval: { type: "string", default: "60" },
    },
  });
  const report = await measureWrites(Number(values.runs), Number(values.interval));
  const width = Math.max(...Object.keys(report.steps).map((s) => s.length));
  console.log("rows written per step, all runs:");
  for (const [step, n] of Object.entries(report.steps).sort(([, a], [, b]) => b - a)) {
    console.log(`  ${step.padEnd(width)}  ${n}`);
  }
  console.log("per run:", report.runs.map((r) => r.rowsWritten).join(" "));
  console.log("total:", report.total);
}
