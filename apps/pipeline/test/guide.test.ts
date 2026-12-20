/**
 * A report's guide (ADR 0039), end to end on the written world: the
 * pipeline's guide step writes it through a scripted model, and the read
 * query layer shows it. The world is the query layer's tests' own
 * (`apps/web/test/world.ts`).
 */
import { Database as SQLite } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import type { GuideResult } from "@bd/contracts";
import { slotId, slotStart } from "@bd/core";
import { drizzleOver } from "@bd/db";
import { sqliteDatabase } from "@bd/db/bun";
import { fakeDriver, type GuideInput, type ModelDriver } from "@bd/judge";
import { createDatabaseReadQueries } from "@bd/queries";
import { HOUR, NOW, RUNNING, WORLD_SETTINGS, writeWorld } from "../../web/test/world.ts";
import { type GuideOutput, guideStep } from "../src/core/guide.ts";
import { changeSettings } from "../src/core/settings.ts";
import { migrate } from "../src/local/migrate.ts";

type Answer = (input: GuideInput) => GuideResult;

/** One paragraph per language that cites the first two waves it was given. */
const plain: Answer = (input) => ({
  texts: input.languages.map((lang) => ({
    lang,
    title: `guide in ${lang}`,
    paragraphs: [
      { text: "what the day was about", refs: input.waves.slice(0, 2).map((w) => w.ref) },
      { text: "and the rest of it", refs: [input.waves.at(-1)?.ref ?? "w1"] },
    ],
  })),
});

function scripted(answers: (Answer | "down")[]) {
  const inputs: GuideInput[] = [];
  const fake = fakeDriver();
  const driver: ModelDriver = {
    ...fake,
    guide: async (input) => {
      inputs.push(input);
      const next = answers.shift() ?? "down";
      if (next === "down") throw new Error("model down");
      const ok = await fake.guide?.(input);
      if (!ok) throw new Error("no fake");
      return { ...ok, value: next(input), provider: "writer-a", model: "m" };
    },
  };
  return { driver, inputs };
}

/**
 * `yesterday: "open"` leaves the day before (it has a report too) without
 * its last version; by default it has one, so only today's guide is due.
 */
async function setup(settings: Record<string, unknown> = {}, opts: { yesterday?: "open" } = {}) {
  const sqlite = new SQLite(":memory:");
  migrate(sqlite);
  const db = sqliteDatabase(sqlite);
  await writeWorld(db, { settings: { ...WORLD_SETTINGS, languages: ["en", "ja"], ...settings } });
  if (opts.yesterday !== "open") {
    sqlite.run(
      `INSERT INTO report_guides (id, kind, period, version, status, final, slot, writer, created_at)
       VALUES ('g-before', 'daily', '2026-11-18', NULL, 'discarded', 1, '20261118T1500', 'writer-a', 0)`,
    );
  }
  const orm = drizzleOver(db);
  const run = async (driver: ModelDriver | null, slot = RUNNING, now = NOW) =>
    (await guideStep({ driver, db }).run({
      slot,
      db: orm,
      now: () => now,
      outputs: new Map(),
    })) as GuideOutput;
  const rows = () =>
    sqlite
      .query(
        `SELECT kind, period, version, status, failed, final, slot FROM report_guides
         WHERE id <> 'g-before' ORDER BY created_at, kind`,
      )
      .all() as {
      kind: string;
      period: string;
      version: number | null;
      status: string;
      failed: string | null;
      final: number;
      slot: string;
    }[];
  /** The site once the run of `slot` has finished. */
  const siteAfter = (slot: string) => {
    sqlite.run("DELETE FROM runs WHERE slot = ?1", [slot]);
    sqlite.run(
      "INSERT INTO runs (slot, status, started_at, finished_at) VALUES (?1, 'done', ?2, ?2 + 1)",
      [slot, slotStart(slot)],
    );
    return createDatabaseReadQueries({
      db,
      clock: { now: () => slotStart(slot) + HOUR },
      writerOutsideSettings: false,
    });
  };
  return { sqlite, db, orm, run, rows, siteAfter };
}

describe("the guide step (ADR 0039)", () => {
  test("off, or with no model: no call and no row", async () => {
    const t = await setup({ guideHours: { daily: 0, weekly: 0, monthly: 0 } });
    const m = scripted([plain]);
    expect(await t.run(m.driver)).toMatchObject({ skipped: "off" });
    await changeSettings(t.orm, NOW - 1, { guideHours: { daily: 6, weekly: 0, monthly: 0 } });
    expect(await t.run(null)).toMatchObject({ skipped: "no-model" });
    const { guide: _guide, ...without } = fakeDriver();
    expect(await t.run(without)).toMatchObject({ skipped: "no-model" });
    expect(m.inputs).toHaveLength(0);
    expect(t.rows()).toEqual([]);
  });

  test("the writer sees the report's summarised waves by ref, with no height, source or address", async () => {
    const t = await setup({ guideHours: { daily: 6, weekly: 0, monthly: 0 } });
    const m = scripted([plain]);
    const out = await t.run(m.driver);
    expect(out.failed).toBe(0);
    const input = m.inputs.at(-1);
    if (input === undefined) throw new Error("no call was made");
    expect(input.kind).toBe("daily");
    expect(input.languages).toEqual(["en", "ja"]);
    expect(input.waves.length).toBeGreaterThanOrEqual(3);
    expect(input.waves.map((w) => w.ref)).toEqual(input.waves.map((_, i) => `w${i + 1}`));
    for (const wave of input.waves) {
      expect(Object.keys(wave).sort()).toEqual(
        ["category", "formed", "ref", "summary", "title"].filter(
          (k) => k !== "category" || "category" in wave,
        ),
      );
      expect(wave.summary).toContain("body");
      expect(`${wave.title} ${wave.summary}`).not.toMatch(/https?:|\.example/);
    }
  });

  test("a guide that passes is a published version the site shows once the run has finished", async () => {
    const t = await setup({ guideHours: { daily: 6, weekly: 0, monthly: 0 } });
    const m = scripted([plain]);
    const out = await t.run(m.driver);
    expect(out.written).toEqual([{ kind: "daily", period: "2026-11-19", final: false }]);
    expect(t.rows()).toEqual([
      {
        kind: "daily",
        period: "2026-11-19",
        version: 1,
        status: "published",
        failed: null,
        final: 0,
        slot: RUNNING,
      },
    ]);
    // Not while the run that wrote it is still going.
    const during = createDatabaseReadQueries({
      db: t.db,
      clock: { now: () => NOW },
      writerOutsideSettings: false,
    });
    expect((await during.report({ kind: "daily", period: "2026-11-19" }))?.guide).toBeNull();
    const report = await t.siteAfter(RUNNING).report({ kind: "daily", period: "2026-11-19" });
    const guide = report?.guide;
    if (!guide) throw new Error("the report has no guide");
    expect(guide.final).toBe(false);
    expect(guide.texts.map((x) => [x.lang, x.title])).toEqual([
      ["en", "guide in en"],
      ["ja", "guide in ja"],
    ]);
    // The refs became the waves' slugs, in the report's order.
    const slugs = new Set(report?.waves.map((w) => w.slug));
    const cited = guide.texts[0]?.paragraphs.map((p) => p.waves) ?? [];
    expect(cited.map((c) => c.length)).toEqual([2, 1]);
    for (const slug of cited.flat()) expect(slugs.has(slug)).toBe(true);
    // The calls are on the record, under the summarize chain.
    expect(t.sqlite.query("SELECT task, prompt_version, outcome FROM model_calls").all()).toEqual([
      { task: "summarize", prompt_version: null, outcome: "ok" },
    ]);
  });

  test("the same slot again writes nothing twice; the next version waits guideHours", async () => {
    const t = await setup({ guideHours: { daily: 6, weekly: 0, monthly: 0 } });
    const m = scripted([plain, plain, plain]);
    await t.run(m.driver);
    expect((await t.run(m.driver)).written).toHaveLength(1);
    expect(m.inputs).toHaveLength(1);
    const later = (hours: number) => slotId(slotStart(RUNNING) + hours * HOUR, 60);
    expect((await t.run(m.driver, later(5), NOW + 5 * HOUR)).written).toEqual([]);
    expect(m.inputs).toHaveLength(1);
    expect((await t.run(m.driver, later(6), NOW + 6 * HOUR)).written).toHaveLength(1);
    expect(t.rows().map((r) => r.version)).toEqual([1, 2]);
  });

  test("a failed call writes no row and is due again; a guide that fails a check is discarded, and the earlier version stays", async () => {
    const t = await setup({ guideHours: { daily: 1, weekly: 0, monthly: 0 } });
    const invented: Answer = (input) => ({
      texts: plain(input).texts.map((x) => ({
        ...x,
        paragraphs: [{ text: "Zorblatt Industries lost 48,213 customers", refs: ["w1"] }],
      })),
    });
    const stray: Answer = (input) => ({
      texts: plain(input).texts.map((x) => ({
        ...x,
        paragraphs: [{ text: "about something else", refs: ["w99"] }],
      })),
    });
    const m = scripted(["down", plain, invented, stray]);
    expect(await t.run(m.driver)).toMatchObject({ failed: 1, written: [] });
    expect(t.rows()).toEqual([]);
    const later = (hours: number) => slotId(slotStart(RUNNING) + hours * HOUR, 60);
    expect((await t.run(m.driver, later(1), NOW + HOUR)).written).toHaveLength(1);
    expect((await t.run(m.driver, later(2), NOW + 2 * HOUR)).discarded).toEqual([
      { kind: "daily", period: "2026-11-19", check: "facts" },
    ]);
    expect((await t.run(m.driver, later(3), NOW + 3 * HOUR)).discarded).toEqual([
      { kind: "daily", period: "2026-11-19", check: "ref" },
    ]);
    expect(t.rows().map((r) => [r.status, r.version, r.failed])).toEqual([
      ["published", 1, null],
      ["discarded", null, "facts"],
      ["discarded", null, "ref"],
    ]);
    // A discarded version has no text, and the site keeps the published one.
    expect(t.sqlite.query("SELECT COUNT(*) AS n FROM report_guide_texts").get()).toEqual({
      n: 2,
    });
    const report = await t.siteAfter(later(3)).report({ kind: "daily", period: "2026-11-19" });
    expect(report?.guide?.texts[0]?.title).toBe("guide in en");
  });

  test("guidesPerRun caps the calls; a period that is over gets its last version first", async () => {
    const t = await setup(
      { guideHours: { daily: 6, weekly: 0, monthly: 0 }, guidesPerRun: 1 },
      { yesterday: "open" },
    );
    const m = scripted([plain, plain]);
    expect(await t.run(m.driver)).toMatchObject({
      written: [{ kind: "daily", period: "2026-11-18", final: true }],
      deferred: 1,
    });
    expect(m.inputs.map((i) => i.final)).toEqual([true]);
    // The next run writes today's; yesterday's last version is not written again.
    const next = slotId(slotStart(RUNNING) + HOUR, 60);
    expect((await t.run(m.driver, next, NOW + HOUR)).written).toEqual([
      { kind: "daily", period: "2026-11-19", final: false },
    ]);
    expect(t.rows().map((r) => [r.period, r.final])).toEqual([
      ["2026-11-18", 1],
      ["2026-11-19", 0],
    ]);
    const site = t.siteAfter(next);
    expect((await site.report({ kind: "daily", period: "2026-11-18" }))?.guide?.final).toBe(true);
  });
});
