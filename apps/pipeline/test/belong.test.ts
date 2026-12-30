import { describe, expect, test } from "bun:test";
import { drizzleOver } from "@bd/db";
import { type BelongInput, fakeDriver, type ModelDriver } from "@bd/judge";
import { assignStep } from "../src/core/assign.ts";
import { type BelongOutput, belongStep, takenOutOf } from "../src/core/belong.ts";
import { computeStep } from "../src/core/compute.ts";
import { createDeskActions } from "../src/core/desk.ts";
import type { StepContext } from "../src/core/runner.ts";
import { changeSettings } from "../src/core/settings.ts";
import { attended, d1Limited, migratedDatabase, NOW, SLOT } from "./helpers.ts";

const SLOTS = [SLOT, "20261119T0600", "20261119T0700", "20261119T0800", "20261119T0900"];
const THREE = ["hn", "lobsters", "github"];

function scripted(off: (input: BelongInput) => string[]) {
  const inputs: BelongInput[] = [];
  const fake = fakeDriver();
  const driver: ModelDriver = {
    ...fake,
    belong: async (input) => {
      inputs.push(input);
      const notThisStory = off(input);
      const ok = await fake.belong?.(input);
      if (!ok) throw new Error("no fake");
      return { ...ok, value: { notThisStory } };
    },
  };
  return { driver, inputs };
}
const none = () => scripted(() => []);
const down = () =>
  scripted(() => {
    throw new Error("model down");
  });

async function setup(settings: Parameters<typeof changeSettings>[2] = {}) {
  const { db, sqlite } = migratedDatabase();
  const orm = drizzleOver(d1Limited(db));
  await changeSettings(orm, NOW - 1, { belongMode: "apply", ...settings });
  const ctx = (slot = SLOT): StepContext => ({
    slot,
    db: orm,
    now: () => NOW,
    outputs: new Map(),
  });
  const echo = (topicId: string, id: string, group: string, at = NOW - 60_000) =>
    sqlite.run(
      `INSERT INTO echoes (id, url, group_id, title, excerpt, first_seen_at, first_slot, topic_id)
       VALUES (?1, ?2, ?3, ?4, NULL, ?5, ?6, ?7)`,
      [id, `https://${id}.test/`, group, `Title ${id}`, at, SLOT, topicId],
    );
  const topic = (id: string, groups: string[], up = false) => {
    sqlite.run(
      `INSERT INTO topics (id, slug, name, state, created_at, formed_at)
       VALUES (?1, ?1, ?1, ?2, 0, ?3)`,
      [id, up ? "up" : "echo", up ? NOW - 3_600_000 : null],
    );
    attended(sqlite, id);
    groups.forEach((g, i) => {
      echo(id, `${id}-${i}`, g, NOW - 60_000 + i);
    });
  };
  const run = async (driver: ModelDriver | null, slot = SLOT) =>
    (await belongStep({ driver }).run(ctx(slot))) as BelongOutput;
  const compute = async (slot = SLOT) =>
    (await computeStep({}).run(ctx(slot))) as { formed: string[] };
  const topicOf = (id: string) =>
    (
      sqlite.query("SELECT topic_id FROM echoes WHERE id = ?1").get(id) as {
        topic_id: string | null;
      }
    ).topic_id;
  const holds = () =>
    sqlite.query("SELECT slot, topic_id, reason FROM topic_holds ORDER BY slot, topic_id").all();
  return { db, sqlite, orm, ctx, echo, topic, run, compute, topicOf, holds };
}

describe("belong step", () => {
  test("off, or with no model: nothing is asked, held or taken out", async () => {
    const t = await setup({ belongMode: "off" });
    t.topic("a", THREE);
    const m = none();
    expect((await t.run(m.driver)).skipped).toBe("off");
    await changeSettings(t.orm, NOW - 1, { belongMode: "apply" });
    expect((await t.run(null)).skipped).toBe("no-model");
    expect(m.inputs).toEqual([]);
    expect(t.holds()).toEqual([]);
    expect((await t.compute()).formed).toEqual(["a"]);
  });

  test("asks about topics about to form, then waves; each echo once", async () => {
    const t = await setup();
    t.topic("wave", ["hn", "lobsters", "github", "devto"], true);
    t.topic("ready", THREE);
    t.topic("small", ["hn", "lobsters"]);
    const m = none();
    expect(await t.run(m.driver)).toEqual({
      candidates: 2,
      checked: 7,
      off: 0,
      removed: 0,
      waiting: 0,
      mostlyOff: 0,
      failed: 0,
      deferred: 0,
    });
    expect(m.inputs.map((i) => i.name)).toEqual(["ready", "wave"]);
    expect(m.inputs[0]).toEqual({
      name: "ready",
      known: [],
      echoes: [0, 1, 2].map((i) => ({ id: `ready-${i}`, title: `Title ready-${i}` })),
    });
    t.echo("wave", "late", "reddit");
    await t.run(m.driver, SLOTS[1]);
    expect(m.inputs).toHaveLength(3);
    expect(m.inputs[2]?.echoes.map((e) => e.id)).toEqual(["late"]);
    expect(m.inputs[2]?.known).toEqual([0, 1, 2, 3].map((i) => `Title wave-${i}`));
    expect(
      t.sqlite.query("SELECT task, COUNT(*) AS n FROM model_calls GROUP BY task").all(),
    ).toEqual([{ task: "assign", n: 3 }]);
  });

  test(`record stores the answers and changes nothing; apply then acts on them`, async () => {
    const t = await setup({ belongMode: "record" });
    t.topic("a", THREE);
    const m = scripted(() => ["a-1"]);
    expect(await t.run(m.driver)).toMatchObject({ checked: 3, off: 1, removed: 0, waiting: 0 });
    expect(t.topicOf("a-1")).toBe("a");
    expect(t.holds()).toEqual([]);
    await changeSettings(t.orm, NOW - 1, { belongMode: "apply" });
    expect(await t.run(m.driver)).toMatchObject({ checked: 0, removed: 1 });
    expect(m.inputs).toHaveLength(1);
    expect(t.topicOf("a-1")).toBeNull();
    expect((await t.compute()).formed).toEqual([]);
  });

  test("up to half leave a wave; the rest stay", async () => {
    const t = await setup();
    t.topic("w", [...THREE, "devto"], true);
    expect(await t.run(scripted(() => ["w-2", "w-3"]).driver)).toMatchObject({ removed: 2 });
    expect([0, 1, 2, 3].map((i) => t.topicOf(`w-${i}`))).toEqual(["w", "w", null, null]);
  });

  test(`more than half: none leaves, a topic is held and a wave is not`, async () => {
    const t = await setup({});
    t.topic("a", THREE);
    t.topic("w", THREE, true);
    const m = scripted((i) => i.echoes.slice(1).map((e) => e.id));
    expect(await t.run(m.driver)).toMatchObject({ off: 4, removed: 0, mostlyOff: 1, waiting: 0 });
    expect(t.holds()).toEqual([{ slot: SLOT, topic_id: "a", reason: "mostly_off" }]);
    expect((await t.compute()).formed).not.toContain("a");
    expect(await t.run(m.driver, SLOTS[1])).toMatchObject({ mostlyOff: 1, checked: 0 });
    expect(m.inputs).toHaveLength(2);
  });

  test("no answer: the topic waits belongWaitRuns runs, then forms by the old rules", async () => {
    const t = await setup({ belongWaitRuns: 2 });
    t.topic("a", THREE);
    for (const slot of SLOTS.slice(0, 2)) {
      expect(await t.run(down().driver, slot)).toMatchObject({ failed: 1, waiting: 1 });
      expect((await t.compute(slot)).formed).toEqual([]);
    }
    expect(await t.run(down().driver, SLOTS[2])).toMatchObject({ failed: 1, waiting: 0 });
    expect((await t.compute(SLOTS[2])).formed).toEqual(["a"]);
  });

  test("record never holds a topic back", async () => {
    const t = await setup({ belongMode: "record" });
    t.topic("a", THREE);
    expect(await t.run(down().driver)).toMatchObject({ failed: 1, waiting: 0 });
    expect((await t.compute()).formed).toEqual(["a"]);
  });

  test("an answer naming an echo not offered is dropped whole", async () => {
    const t = await setup();
    t.topic("a", THREE);
    expect(await t.run(scripted(() => ["a-1", "x"]).driver)).toMatchObject({
      failed: 1,
      checked: 0,
      waiting: 1,
    });
    expect(t.sqlite.query("SELECT * FROM echo_checks").all()).toEqual([]);
  });

  test("belongPerRun and belongEchoes bound the calls; a retry replaces the slot's holds", async () => {
    const t = await setup({ belongPerRun: 2, belongEchoes: 2 });
    t.topic("a", THREE);
    t.topic("b", THREE);
    const m = none();
    expect(await t.run(m.driver)).toMatchObject({ checked: 3, deferred: 1, waiting: 1 });
    expect(m.inputs.map((i) => i.echoes.length)).toEqual([2, 1]);
    expect(await t.run(m.driver)).toMatchObject({ checked: 3, deferred: 0, waiting: 0 });
    expect(t.holds()).toEqual([]);
  });

  test("an echo an editor placed, or restored, is never asked about nor taken out", async () => {
    const t = await setup();
    t.topic("a", THREE);
    t.sqlite.run(
      `INSERT INTO topic_edits (kind, topic_id, echo_id, editor, at)
       VALUES ('reassign', 'a', 'a-0', 'ed', 1)`,
    );
    t.sqlite.run(
      `INSERT INTO echo_checks (topic_id, echo_id, slot, belongs, provider, model, at, restored_at)
       VALUES ('a', 'a-1', 'x', 0, 'p', 'm', 1, 2)`,
    );
    const m = none();
    expect(await t.run(m.driver)).toMatchObject({ checked: 1, removed: 0 });
    expect(m.inputs[0]?.echoes.map((e) => e.id)).toEqual(["a-2"]);
    expect(m.inputs[0]?.known).toEqual(["Title a-0", "Title a-1"]);
  });

  test("assign does not put an echo back in the topic it was taken out of", async () => {
    const t = await setup();
    t.topic("w", [...THREE, "devto"], true);
    await t.run(scripted(() => ["w-3"]).driver);
    const fake = fakeDriver();
    const into = (topicId: string): ModelDriver => ({
      ...fake,
      assign: async (input) => ({
        ...(await fake.assign(input)),
        value: { assignments: input.echoes.map((e) => ({ echoId: e.id, topicId })) },
      }),
    });
    const step = (topicId: string) =>
      assignStep({ driver: into(topicId), ignoreSourceDates: true }).run(t.ctx(SLOTS[1]));
    expect(await step("w")).toMatchObject({ assigned: 0, rejected: 1 });
    expect(t.topicOf("w-3")).toBeNull();
    t.topic("other", ["hn"]);
    expect(await step("other")).toMatchObject({ assigned: 1 });
    expect(t.topicOf("w-3")).toBe("other");
  });

  test("echoes taken out do not count toward a lopsided group with good ones", async () => {
    const t = await setup();
    t.topic("w", [...THREE, "devto", "reddit", "lemmy", "mastodon", "arxiv"], true);
    await t.run(scripted(() => ["w-4", "w-5", "w-6", "w-7"]).driver);
    t.sqlite.run("UPDATE echoes SET title = 'Unlike anything ' || id WHERE topic_id IS NULL");
    for (const id of ["good1", "good2"]) {
      t.echo("w", id, "hn");
      t.sqlite.run(
        "UPDATE echoes SET topic_id = NULL, title = 'Something else ' || id WHERE id = ?1",
        [id],
      );
    }
    const fake = fakeDriver();
    const driver: ModelDriver = {
      ...fake,
      assign: async (input) => ({
        ...(await fake.assign(input)),
        value: { assignments: input.echoes.map((e) => ({ echoId: e.id, topicId: "w" })) },
      }),
    };
    expect(
      await assignStep({ driver, ignoreSourceDates: true }).run(t.ctx(SLOTS[1])),
    ).toMatchObject({ assigned: 2, rejected: 4 });
    expect([t.topicOf("good1"), t.topicOf("w-4")]).toEqual(["w", null]);
  });

  test(`a wave merged into a held topic stays a wave, and its removed echoes stay out`, async () => {
    const t = await setup({});
    t.topic("held", THREE);
    t.topic("w", [...THREE, "devto"]);
    const m = scripted((i) => (i.name === "held" ? i.echoes.slice(1).map((e) => e.id) : ["w-3"]));
    expect(await t.run(m.driver)).toMatchObject({ mostlyOff: 1, removed: 1 });
    expect((await t.compute()).formed).toEqual(["w"]);
    t.sqlite.run(
      `INSERT INTO run_steps (slot, step, status, attempts, output, finished_at)
         VALUES (?1, 'compute', 'done', 1, '{}', ?2)`,
      [SLOT, NOW],
    );
    const desk = createDeskActions(t.db, { now: () => NOW });
    const who = { id: "ed", method: "access" as const };
    expect((await desk.mergeTopics(who, { from: "w", into: "held" })).kind).toBe("ok");
    expect(
      t.sqlite
        .query("SELECT state FROM wave_points WHERE topic_id = 'held' AND slot = ?1")
        .get(SLOT),
    ).toEqual({ state: "up" });
    expect(t.sqlite.query("SELECT state FROM topics WHERE id = 'held'").get()).toEqual({
      state: "up",
    });
    expect([...((await takenOutOf(t.orm, ["w-3"])).get("w-3") ?? [])].sort()).toEqual([
      "held",
      "w",
    ]);
  });

  test("a topic in ebb takes no call from a wave, until new echoes bring it back", async () => {
    const t = await setup({ belongPerRun: 1 });
    t.topic("quiet", THREE.slice(0, 2));
    t.sqlite.run("UPDATE echoes SET first_seen_at = ?1 WHERE topic_id = 'quiet'", [
      NOW - 3 * 86_400_000,
    ]);
    t.sqlite.run(
      `INSERT INTO event_points (slot, topic_id, state, early, heat, peak_heat, wave_at,
         first_seen_at, lead_hours, to_wave_hours, momentum, rising, participants, revision)
       VALUES ('20261117T0400', 'quiet', 'resonance', 80, 1, 1, NULL, ?1, NULL, NULL, 0, 0, 2, 1)`,
      [NOW - 3 * 86_400_000],
    );
    t.topic("w", THREE, true);
    const asked: string[] = [];
    const m = scripted((i) => {
      asked.push(i.name);
      return [];
    });
    expect(await t.run(m.driver)).toMatchObject({ candidates: 1, checked: 3, deferred: 0 });
    expect(asked).toEqual(["w"]);
    for (const [i, g] of THREE.entries()) t.echo("quiet", `back-${i}`, g);
    expect(await t.run(m.driver)).toMatchObject({ candidates: 1, checked: 5 });
    expect(asked).toEqual(["w", "quiet"]);
  });

  test("waves on the board are asked about before flat ones, however many echoes those have", async () => {
    const t = await setup({ belongPerRun: 1 });
    t.topic("flat", [...THREE, "devto", "reddit"], true);
    t.sqlite.run("UPDATE topics SET state = 'flat', went_flat_at = ?1 WHERE id = 'flat'", [NOW]);
    t.topic("w", THREE, true);
    const asked: string[] = [];
    const m = scripted((i) => {
      asked.push(i.name);
      return [];
    });
    await t.run(m.driver);
    await t.run(m.driver);
    expect(asked).toEqual(["w", "flat"]);
  });

  for (const threshold of [0, 55]) {
    test(`a held resonance is still computed and ebbs, never a wave (threshold ${threshold})`, async () => {
      const t = await setup({ attentionThreshold: threshold });
      t.topic("a", THREE);
      t.sqlite.run(
        `INSERT INTO event_points (slot, topic_id, state, early, heat, peak_heat, wave_at,
           first_seen_at, lead_hours, to_wave_hours, momentum, rising, participants, revision)
         VALUES ('20261119T0400', 'a', 'resonance', 80, 1, 1, NULL, ?1, NULL, NULL, 0, 0, 2, 1)`,
        [NOW - 60_000],
      );
      const state = () =>
        t.sqlite
          .query("SELECT slot, state FROM event_points WHERE topic_id = 'a' ORDER BY slot DESC")
          .get() as { slot: string; state: string };
      const m = scripted((i) => i.echoes.slice(1).map((e) => e.id));
      expect(await t.run(m.driver)).toMatchObject({ mostlyOff: 1 });
      await t.compute();
      expect(state()).toEqual({ slot: SLOT, state: "resonance" });
      const later = "20261121T1200";
      expect(await t.run(m.driver, later)).toMatchObject({ removed: 0 });
      await t.compute(later);
      expect(state()).toEqual({ slot: later, state: "ebb" });
    });
  }
});
