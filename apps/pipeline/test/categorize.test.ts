/**
 * The categorize step (owner, 2026-12-21): recent waves with no category
 * get one from a scripted model; a category already given is never
 * changed, and an answer's unknown refs and keys are dropped.
 */
import { Database as SQLite } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import type { CategorizeResult } from "@bd/contracts";
import { drizzleOver } from "@bd/db";
import { sqliteDatabase } from "@bd/db/bun";
import { type CategorizeInput, fakeDriver, type ModelDriver } from "@bd/judge";
import {
  type CategorizeOutput,
  categorizeStep,
  validateCategories,
} from "../src/core/categorize.ts";
import { changeSettings } from "../src/core/settings.ts";
import { migrate } from "../src/local/migrate.ts";

const SLOT = "20261221T0200";
const NOW = Date.UTC(2026, 11, 21, 2, 5);

type Answer = (input: CategorizeInput) => CategorizeResult;

function scripted(answer: Answer | "down") {
  const inputs: CategorizeInput[] = [];
  const fake = fakeDriver();
  const driver: ModelDriver = {
    ...fake,
    categorize: async (input) => {
      inputs.push(input);
      if (answer === "down") throw new Error("model down");
      const ok = await fake.categorize?.(input);
      if (!ok) throw new Error("no fake");
      return { ...ok, value: answer(input) };
    },
  };
  return { driver, inputs };
}

/**
 * Topics: `a` (tallest, summarised), `b` (named only), `c` (already
 * `security`), `old` (up 40 days ago only), `merged` (merged away),
 * `flat` (never up).
 */
function setup() {
  const sqlite = new SQLite(":memory:");
  migrate(sqlite);
  const topic = (id: string, extra = "") =>
    sqlite.run(
      `INSERT INTO topics (id, slug, name, state, created_at${extra ? ", " + extra.split("=")[0] : ""})
       VALUES ('${id}', '${id}-slug', '${id} name', 'up', 0${extra ? ", " + extra.split("=")[1] : ""})`,
    );
  topic("a");
  topic("b");
  topic("c", "category='security'");
  topic("old");
  topic("merged", "merged_into='a'");
  topic("flat");
  const point = (slot: string, id: string, height: number, state = "up") =>
    sqlite.run(
      `INSERT INTO wave_points (slot, topic_id, state, height, source_count, echo_count)
       VALUES ('${slot}', '${id}', '${state}', ${height}, 3, 5)`,
    );
  point("20261220T1000", "a", 90);
  point("20261220T1000", "b", 120);
  point("20261219T1000", "a", 200);
  point("20261220T1000", "c", 300);
  point("20261111T1000", "old", 500);
  point("20261220T1000", "merged", 400);
  point("20261220T1000", "flat", 10, "echo");
  sqlite.run(
    `INSERT INTO summaries (id, topic_id, version, status, reason, writer, slot, created_at)
     VALUES ('s1', 'a', 1, 'published', 'formed', 'w', '20261219T1000', 0),
            ('s2', 'a', 2, 'published', 'new_echoes', 'w', '20261220T1000', 1)`,
  );
  sqlite.run(
    `INSERT INTO summary_texts (summary_id, lang, title, body) VALUES
       ('s1', 'en', 'A old title', 'a old body'),
       ('s2', 'en', 'A title', 'a body'),
       ('s2', 'zh', 'A 标题', 'a 正文')`,
  );
  const orm = drizzleOver(sqliteDatabase(sqlite));
  const run = async (driver: ModelDriver | null) =>
    (await categorizeStep({ driver }).run({
      slot: SLOT,
      db: orm,
      now: () => NOW,
      outputs: new Map(),
    })) as CategorizeOutput;
  const categories = () =>
    Object.fromEntries(
      (
        sqlite.query("SELECT id, category FROM topics ORDER BY id").all() as {
          id: string;
          category: string | null;
        }[]
      ).map((r) => [r.id, r.category]),
    );
  return { sqlite, orm, run, categories };
}

describe("the categorize step (owner, 2026-12-21)", () => {
  test("recent waves with no category, tallest first, by ref with their latest English summary", async () => {
    const t = setup();
    const { driver, inputs } = scripted((input) => ({
      categories: input.topics.map((x) => ({ ref: x.ref, category: "policy-business" })),
    }));
    const out = await t.run(driver);
    expect(inputs).toHaveLength(1);
    expect(inputs[0]?.topics).toEqual([
      { ref: "t1", title: "A title", summary: "a body" },
      { ref: "t2", title: "b name" },
    ]);
    expect(inputs[0]?.categories).toContain("models");
    expect(out).toEqual({ asked: 2, categorized: 2, dropped: 0, failed: 0 });
    expect(t.categories()).toEqual({
      a: "policy-business",
      b: "policy-business",
      c: "security",
      flat: null,
      merged: null,
      old: null,
    });
    // Nothing left to ask: no call.
    const again = scripted(() => ({ categories: [] }));
    expect((await t.run(again.driver)).skipped).toBe("none");
    expect(again.inputs).toHaveLength(0);
  });

  test("a key not offered, a ref not given or named twice is dropped; the topic is asked again", async () => {
    const t = setup();
    const { driver } = scripted(() => ({
      categories: [
        { ref: "t1", category: "sports" },
        { ref: "t2", category: "models" },
        { ref: "t9", category: "models" },
      ],
    }));
    expect(await t.run(driver)).toEqual({ asked: 2, categorized: 1, dropped: 1, failed: 0 });
    expect(t.categories().a).toBeNull();
    expect(t.categories().b).toBe("models");
    expect(
      validateCategories(
        {
          categories: [
            { ref: "t1", category: "models" },
            { ref: "t1", category: "agents" },
          ],
        },
        [{ ref: "t1", id: "a" }],
        ["models", "agents"],
      ).size,
    ).toBe(0);
  });

  test("never changes a category given meanwhile", async () => {
    const t = setup();
    const { driver } = scripted((input) => {
      t.sqlite.run("UPDATE topics SET category = 'research' WHERE id = 'a'");
      return { categories: input.topics.map((x) => ({ ref: x.ref, category: "models" })) };
    });
    await t.run(driver);
    expect(t.categories().a).toBe("research");
    expect(t.categories().b).toBe("models");
  });

  test("off with categorizePerRun 0 or no categories; skipped with no model; a failed call writes nothing", async () => {
    const t = setup();
    expect((await t.run(null)).skipped).toBe("no-model");
    const down = await t.run(scripted("down").driver);
    expect(down.failed).toBe(1);
    expect(t.categories().a).toBeNull();
    await changeSettings(t.orm, NOW - 1, { categorizePerRun: 0 });
    expect((await t.run(scripted(() => ({ categories: [] })).driver)).skipped).toBe("off");
    await changeSettings(t.orm, NOW - 1, { categorizePerRun: 1, topicCategories: [] });
    expect((await t.run(scripted(() => ({ categories: [] })).driver)).skipped).toBe("off");
  });

  test("at most categorizePerRun topics a call", async () => {
    const t = setup();
    await changeSettings(t.orm, NOW - 1, { categorizePerRun: 1 });
    const { driver, inputs } = scripted(() => ({ categories: [] }));
    await t.run(driver);
    expect(inputs[0]?.topics.map((x) => x.title)).toEqual(["A title"]);
  });
});
