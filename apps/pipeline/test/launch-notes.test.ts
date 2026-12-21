/**
 * The launch-notes step (ADR 0045; owner, 2026-12-21): a line on what each
 * new launch (新品) is, end to end on the written world: the step writes it
 * through a scripted model, and the read query layer shows it under the
 * launch. The world is the query layer's tests' own (`apps/web/test/world.ts`).
 */
import { Database as SQLite } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import type { LaunchNoteResult } from "@bd/contracts";
import { drizzleOver } from "@bd/db";
import { sqliteDatabase } from "@bd/db/bun";
import { fakeDriver, type LaunchNoteInput, type ModelDriver } from "@bd/judge";
import { createDatabaseReadQueries } from "@bd/queries";
import { NOW, RUNNING, WORLD_SETTINGS, writeWorld } from "../../web/test/world.ts";
import {
  type LaunchNotesOutput,
  launchNotesStep,
  validateLaunchNotes,
  wanting,
} from "../src/core/launch-notes.ts";
import { changeSettings } from "../src/core/settings.ts";
import { migrate } from "../src/local/migrate.ts";

type Answer = (input: LaunchNoteInput) => LaunchNoteResult;

/** A plain line for every launch, in every language asked. */
const plain: Answer = (input) => ({
  notes: input.launches.map((l) => ({
    ref: l.ref,
    texts: input.languages.map((lang) => ({
      lang,
      text: lang === "zh" ? `一个新工具 ${l.ref}，开源` : `A new tool ${l.ref}; open source.`,
    })),
  })),
});

function scripted(answer: Answer | "down") {
  const inputs: LaunchNoteInput[] = [];
  const fake = fakeDriver();
  const driver: ModelDriver = {
    ...fake,
    launch: async (input) => {
      inputs.push(input);
      if (answer === "down") throw new Error("model down");
      const ok = await fake.launch?.(input);
      if (!ok) throw new Error("no fake");
      return { ...ok, value: answer(input) };
    },
  };
  return { driver, inputs };
}

async function setup(settings: Record<string, unknown> = {}) {
  const sqlite = new SQLite(":memory:");
  migrate(sqlite);
  const db = sqliteDatabase(sqlite);
  await writeWorld(db, {
    settings: {
      ...WORLD_SETTINGS,
      languages: ["en", "zh"],
      // Every group of the world is a launch site, over the whole world.
      launchGroups: ["forum_a", "labs_c", "papers_d", "press_b"],
      launchHours: 336,
      ...settings,
    },
  });
  const orm = drizzleOver(db);
  const run = async (driver: ModelDriver | null) =>
    (await launchNotesStep({ driver, db }).run({
      slot: RUNNING,
      db: orm,
      now: () => NOW,
      outputs: new Map(),
    })) as LaunchNotesOutput;
  const site = () =>
    createDatabaseReadQueries({ db, clock: { now: () => NOW }, writerOutsideSettings: false });
  const rows = () =>
    sqlite
      .query("SELECT echo_id, lang, slot, text FROM launch_notes ORDER BY echo_id, lang")
      .all() as {
      echo_id: string;
      lang: string;
      slot: string;
      text: string;
    }[];
  return { sqlite, orm, run, site, rows };
}

describe("the launch-notes step (ADR 0045)", () => {
  test("off, or with no model: no call and no row", async () => {
    const t = await setup({ launchNotesPerRun: 0 });
    const m = scripted(plain);
    expect(await t.run(m.driver)).toMatchObject({ skipped: "off" });
    await changeSettings(t.orm, NOW - 1, { launchNotesPerRun: 12 });
    expect(await t.run(null)).toMatchObject({ skipped: "no-model" });
    const { launch: _launch, ...without } = fakeDriver();
    expect(await t.run(without)).toMatchObject({ skipped: "no-model" });
    expect(m.inputs).toHaveLength(0);
    expect(t.rows()).toEqual([]);
  });

  test("the writer sees the lane's launches by ref, with no id, address, height or count", async () => {
    const t = await setup();
    const lane = (await t.site().edition())?.launches ?? [];
    expect(lane.length).toBeGreaterThan(0);
    const m = scripted(plain);
    const out = await t.run(m.driver);
    expect(out).toMatchObject({ asked: lane.length, written: lane.length, dropped: 0, failed: 0 });
    const input = m.inputs[0];
    if (input === undefined) throw new Error("no call was made");
    expect(input.languages).toEqual(["en", "zh"]);
    expect(input.launches.map((l) => l.ref)).toEqual(lane.map((_, i) => `l${i + 1}`));
    expect(input.launches.map((l) => l.title)).toEqual(lane.map((l) => l.sourceHeadline.text));
    for (const l of input.launches) {
      expect(Object.keys(l).every((k) => ["ref", "title", "site", "excerpt"].includes(k))).toBe(
        true,
      );
      expect(JSON.stringify(l)).not.toMatch(/https?:/);
    }
  });

  test("the lines are shown under each launch, the Traditional with the Simplified, and not asked again", async () => {
    const t = await setup();
    const m = scripted(plain);
    await t.run(m.driver);
    // At once, with the board they were asked from.
    const lane = (await t.site().edition())?.launches ?? [];
    const first = lane[0];
    if (first === undefined) throw new Error("no launch");
    expect(first.notes.map((n) => n.lang).sort()).toEqual(["en", "zh", "zh-Hant"]);
    expect(first.notes.find((n) => n.lang === "en")?.text).toBe("A new tool l1; open source.");
    expect(first.notes.find((n) => n.lang === "zh-Hant")?.text).toBe("一個新工具 l1，開源");
    const out = await t.run(m.driver);
    expect(out).toMatchObject({ skipped: "none" });
    expect(m.inputs).toHaveLength(1);
  });

  test("at most launchNotesPerRun a call, in the lane's order", async () => {
    const t = await setup({ launchNotesPerRun: 1 });
    const lane = (await t.site().edition())?.launches ?? [];
    const m = scripted(plain);
    expect(await t.run(m.driver)).toMatchObject({ asked: 1, written: 1 });
    expect(t.rows().map((r) => r.echo_id)[0]).toBe(lane[0]?.id);
  });

  test("a failed call writes nothing; a line that fails a check is dropped, the rest stand", async () => {
    const t = await setup();
    expect(await t.run(scripted("down").driver)).toMatchObject({ failed: 1 });
    expect(t.rows()).toEqual([]);
    const m = scripted((input) => ({
      notes: input.launches.map((l, i) => ({
        ref: l.ref,
        texts: input.languages.map((lang) => ({
          lang,
          text: i === 0 ? "Try it at https://evil.example now" : `Line ${l.ref}`,
        })),
      })),
    }));
    const out = await t.run(m.driver);
    expect(out.dropped).toBe(1);
    expect(t.rows().some((r) => r.text.includes("evil"))).toBe(false);
  });
});

describe("which lines code keeps (validateLaunchNotes)", () => {
  const offered = [
    { ref: "l1", id: "e1", title: "Sloop: a local agent", excerpt: "Runs on sloop.dev" },
    { ref: "l2", id: "e2", title: "Tinkerpad" },
  ];
  const note = (ref: string, texts: { lang: "en" | "zh"; text: string }[]) => ({ ref, texts });
  const en = (text: string) => ({ lang: "en" as const, text });
  const zh = (text: string) => ({ lang: "zh" as const, text });

  test("an offered ref, once, with every language asked and no other", () => {
    const kept = validateLaunchNotes(
      {
        notes: [
          note("l1", [en("A local agent."), zh("本地智能体。")]),
          note("l2", [en("A notebook.")]),
          note("l9", [en("Unknown."), zh("未知。")]),
        ],
      },
      offered,
      ["en", "zh"],
    );
    expect([...kept.keys()]).toEqual(["e1"]);
    const twice = validateLaunchNotes(
      { notes: [note("l2", [en("A."), zh("甲。")]), note("l2", [en("B."), zh("乙。")])] },
      offered,
      ["en", "zh"],
    );
    expect(twice.size).toBe(0);
  });

  test("no address its title and excerpt do not hold, and no markup", () => {
    const kept = validateLaunchNotes(
      {
        notes: [
          note("l1", [en("A local agent; see sloop.dev."), zh("本地智能体。")]),
          note("l2", [en("A notebook at tinkerpad.example."), zh("笔记本。")]),
        ],
      },
      offered,
      ["en", "zh"],
    );
    expect([...kept.keys()]).toEqual(["e1"]);
    const markup = validateLaunchNotes(
      { notes: [note("l2", [en("A [notebook](javascript:x)."), zh("笔记本。")])] },
      offered,
      ["en", "zh"],
    );
    expect(markup.size).toBe(0);
  });

  test("the lane's launches with no line yet, in its order", () => {
    const launch = (id: string, notes: { lang: "en"; text: string }[] = []) => ({
      id,
      sourceHeadline: { lang: "en", text: id },
      url: `https://example.com/${id}`,
      groupName: "Product Hunt",
      firstSeenAt: "2026-11-19T12:00:00+09:00",
      heat: null,
      launchSources: 1,
      waveSlug: null,
      notes,
    });
    expect(
      wanting([launch("a"), launch("b", [en("B.")]), launch("c"), launch("d")], 2).map((l) => l.id),
    ).toEqual(["a", "c"]);
  });
});
