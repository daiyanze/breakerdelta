import { Database as SQLite } from "bun:sqlite";
import { expect, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startBridge } from "../apps/local/bridge.ts";
import { createPipeline, pipelineConfig } from "../apps/pipeline/src/core/app.ts";
import type { AssignOutput } from "../apps/pipeline/src/core/assign.ts";
import { fixtureFetch } from "../apps/pipeline/src/core/fixture-sources.ts";
import { changeSettings } from "../apps/pipeline/src/core/settings.ts";
import type { SummarizeOutput } from "../apps/pipeline/src/core/summarize.ts";
import { directoryBlobs } from "../apps/pipeline/src/local/blobs.ts";
import { migrate } from "../apps/pipeline/src/local/migrate.ts";
import { readFixture } from "../apps/pipeline/src/local/server.ts";
import { sqliteDatabase } from "../packages/db/src/bun/index.ts";
import { drizzleOver } from "../packages/db/src/index.ts";
import {
  type DriverPrompts,
  fakeAssign,
  fakeAttend,
  fakeSummarize,
} from "../packages/judge/src/index.ts";

const FAKE_AGENT = join(import.meta.dir, "../apps/local/test/fake-agent.ts");

const STAND_IN: DriverPrompts = {
  assign: (input) => [
    { role: "system", content: "Stand-in assign prompt (#43 writes the real one)." },
    { role: "user", content: `ANSWER: ${JSON.stringify(fakeAssign(input))}` },
  ],
  attend: (input) => [
    { role: "system", content: "Stand-in attend prompt (#675)." },
    { role: "user", content: `ANSWER: ${JSON.stringify(fakeAttend(input))}` },
  ],
  summarize: (input) => [
    { role: "system", content: "Stand-in summarize prompt (#44 writes the real one)." },
    { role: "user", content: `ANSWER: ${JSON.stringify(fakeSummarize(input))}` },
  ],
};

test("a local run assigns and summarizes through the bridge", async () => {
  const dir = mkdtempSync(join(tmpdir(), "bd-bridge-run-"));
  const log = join(dir, "agent-calls.jsonl");
  const command = [process.execPath, FAKE_AGENT, "--log", log, "--tools", ""];
  const bridge = startBridge({ command, port: 0, timeoutMs: 30_000, log: () => {} });

  const sqlite = new SQLite(join(dir, "content.db"), { create: true });
  sqlite.exec("PRAGMA journal_mode = WAL");
  migrate(sqlite);
  const db = sqliteDatabase(sqlite);
  const clock = { now: () => Date.now() };
  try {
    const provider = { name: "bridge", baseUrl: `${bridge.url}/v1`, model: "local-agent" };
    await changeSettings(drizzleOver(db), clock.now() - 1, {
      assignProviders: [provider],
      summarizeProviders: [provider],
    });
    const pipeline = createPipeline(
      {
        db,
        clock,
        blobs: directoryBlobs(join(dir, "blobs")),
        fetch: fixtureFetch(readFixture, clock.now),
      },
      { ...pipelineConfig({}), prompts: STAND_IN },
    );

    const result = await pipeline.tick();
    expect(result).toMatchObject({ status: "done" });

    const output = <T>(step: string) => {
      const row = sqlite.query("SELECT output FROM run_steps WHERE step = ?").get(step) as {
        output: string;
      };
      return JSON.parse(row.output) as T;
    };
    const assign = output<AssignOutput>("assign");
    expect(assign.skipped).toBeUndefined();
    expect(assign.failedBatches).toBe(0);
    expect(assign.assigned).toBeGreaterThan(0);
    const summarize = output<SummarizeOutput>("summarize");
    expect(summarize.skipped).toBeUndefined();
    expect(summarize.failed).toEqual([]);
    expect(summarize.drafted.length).toBeGreaterThan(0);

    const writers = sqlite.query("SELECT DISTINCT writer FROM summaries").all() as {
      writer: string;
    }[];
    expect(writers.map((w) => w.writer)).toEqual(["bridge"]);

    const calls = readFileSync(log, "utf8")
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l) as { argv: string[]; cwd: string; cwdEntries: number });
    const batches = Math.ceil(assign.echoes / 20);
    const attend = output<{ votes: number }>("attend");
    expect(attend.votes).toBeGreaterThan(0);
    expect(calls.length).toBe(batches + attend.votes + summarize.drafted.length);
    expect(new Set(calls.map((c) => c.cwd)).size).toBe(calls.length);
    for (const c of calls) {
      expect(c.argv).toEqual(command.slice(2));
      expect(c.cwdEntries).toBe(0);
      expect(existsSync(c.cwd)).toBe(false);
    }
  } finally {
    await bridge.stop();
    sqlite.close();
  }
}, 60_000);
