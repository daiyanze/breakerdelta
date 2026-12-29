/** The compute step (M1-13, #29) on an in-memory database. */
import { describe, expect, test } from "bun:test";
import { slotStart } from "@bd/core";
import { drizzleOver } from "@bd/db";
import { type ComputeOutput, computeStep } from "../src/core/compute.ts";
import type { StepContext } from "../src/core/runner.ts";
import { changeSettings } from "../src/core/settings.ts";
import { attended, migratedDatabase, NOW, SLOT } from "./helpers.ts";

const DAY = 86_400_000;
const HOUR = 3_600_000;
/** The time the step computes at: the slot's start, not the clock. */
const T = slotStart(SLOT);
const EARLIER = "20261118T0500";
const LATER = "20261119T0600";

function setup() {
  const { db, sqlite } = migratedDatabase();
  const orm = drizzleOver(db);
  const ctx = (slot = SLOT, now = NOW): StepContext => ({
    slot,
    db: orm,
    now: () => now,
    outputs: new Map(),
  });
  /** The output without radar's counts (`events`), which events.test.ts tests. */
  const run = async (slot = SLOT, now = NOW): Promise<Omit<ComputeOutput, "events">> => {
    const { events: _, ...rest } = (await computeStep().run(ctx(slot, now))) as ComputeOutput;
    return rest;
  };

  const topic = (
    id: string,
    o: {
      state?: string;
      formedAt?: number;
      wentFlatAt?: number;
      mergedInto?: string;
      /** Its attention score (#675); null for none. Default: a passing one. */
      attention?: number | null;
    } = {},
  ) => {
    sqlite.run(
      `INSERT INTO topics (id, slug, name, state, created_at, formed_at, went_flat_at, merged_into)
       VALUES (?1, ?1, ?1, ?2, 0, ?3, ?4, ?5)`,
      [id, o.state ?? "echo", o.formedAt ?? null, o.wentFlatAt ?? null, o.mergedInto ?? null],
    );
    const score = o.attention === undefined ? 80 : o.attention;
    if (score !== null) attended(sqlite, id, score);
  };
  /** An echo in `group`, first seen at `seenAt` in `slot`, with heat rows by slot. */
  const echo = (
    id: string,
    topicId: string | null,
    group: string,
    seenAt: number,
    slot = SLOT,
    heats: Record<string, number> = {},
  ) => {
    sqlite.run(
      `INSERT INTO echoes (id, url, group_id, title, first_seen_at, first_slot, topic_id)
       VALUES (?1, ?2, ?3, 't', ?4, ?5, ?6)`,
      [id, `https://x.test/${id}`, group, seenAt, slot, topicId],
    );
    for (const [s, heat] of Object.entries(heats)) {
      sqlite.run("INSERT INTO echo_metrics (echo_id, slot, heat, seen_at) VALUES (?1, ?2, ?3, 0)", [
        id,
        s,
        heat,
      ]);
    }
  };
  const points = (slot = SLOT) =>
    sqlite
      .query(
        `SELECT topic_id, state, height, rank, source_count, echo_count FROM wave_points
         WHERE slot = ?1 ORDER BY topic_id`,
      )
      .all(slot) as {
      topic_id: string;
      state: string;
      height: number;
      rank: number | null;
      source_count: number;
      echo_count: number;
    }[];
  const topicRows = () =>
    sqlite.query("SELECT id, state, formed_at, went_flat_at FROM topics ORDER BY id").all() as {
      id: string;
      state: string;
      formed_at: number | null;
      went_flat_at: number | null;
    }[];
  const allPoints = () => sqlite.query("SELECT * FROM wave_points ORDER BY slot, topic_id").all();
  return { sqlite, orm, run, topic, echo, points, topicRows, allPoints };
}

/** Three echoes from three groups: a wave under the default threshold of 3. */
function threeSources(t: ReturnType<typeof setup>, topicId: string, seenAt = T + 60_000) {
  t.echo(`${topicId}-a`, topicId, "hn", seenAt);
  t.echo(`${topicId}-b`, topicId, "lobsters", seenAt);
  t.echo(`${topicId}-c`, topicId, "github", seenAt);
}

describe("state transitions", () => {
  test("an echo topic below the threshold stays an echo, with no rank", async () => {
    const t = setup();
    t.topic("t1");
    t.echo("e1", "t1", "hn", T + 60_000);
    t.echo("e2", "t1", "lobsters", T + 60_000);
    t.echo("e3", "t1", "hn", T + 60_000);
    const out = await t.run();
    expect(out).toEqual({ topics: 1, up: 0, formed: [], wentFlat: [] });
    expect(t.points()).toEqual([
      {
        topic_id: "t1",
        state: "echo",
        height: expect.any(Number),
        rank: null,
        source_count: 2,
        echo_count: 3,
      },
    ]);
    expect(t.topicRows()).toEqual([
      { id: "t1", state: "echo", formed_at: null, went_flat_at: null },
    ]);
  });

  test("a signal group's echoes and stale echoes do not form a wave (issue 655)", async () => {
    const t = setup();
    for (const id of ["t1", "t2", "t3", "t4"]) t.topic(id);
    // t1: the third group is a signal group by the default groupRoles.
    t.echo("t1-a", "t1", "hn", T + 60_000);
    t.echo("t1-b", "t1", "lobsters", T + 60_000);
    t.echo("t1-c", "t1", "wikipedia", T + 60_000);
    // t2: the Hacker News echo was dated three days before it was seen.
    threeSources(t, "t2");
    t.sqlite.run("UPDATE echoes SET published_at = ?1 WHERE id = 't2-a'", [T - 3 * DAY]);
    // t3: same, but the date is a repository's creation (github): not stale.
    threeSources(t, "t3");
    t.sqlite.run("UPDATE echoes SET published_at = ?1 WHERE id = 't3-c'", [T - 300 * DAY]);
    // t4: dated a day before: within staleHours (48).
    threeSources(t, "t4");
    t.sqlite.run("UPDATE echoes SET published_at = ?1 WHERE id = 't4-a'", [T - DAY]);
    expect((await t.run()).formed).toEqual(["t3", "t4"]);
  });

  test("groupRoles and staleHours come from settings", async () => {
    const t = setup();
    await changeSettings(t.orm, NOW, { groupRoles: { wikipedia: "editorial" }, staleHours: 0 });
    t.topic("t1");
    t.echo("t1-a", "t1", "hn", T + 60_000);
    t.echo("t1-b", "t1", "lobsters", T + 60_000);
    t.echo("t1-c", "t1", "wikipedia", T + 60_000);
    t.sqlite.run("UPDATE echoes SET published_at = ?1 WHERE id = 't1-a'", [T - 30 * DAY]);
    expect((await t.run()).formed).toEqual(["t1"]);
  });

  test("a topic forms only with a passing attention round (issue 675)", async () => {
    const t = setup();
    t.topic("none", { attention: null });
    t.topic("low", { attention: 54 });
    t.topic("ok", { attention: 55 });
    for (const id of ["none", "low", "ok"]) threeSources(t, id);
    expect((await t.run()).formed).toEqual(["ok"]);
  });

  test("the latest round counts, its score the floor of its votes' mean", async () => {
    const t = setup();
    t.topic("t1", { attention: 90 });
    // A later round, two votes: mean 54.5 -> 54, below 55.
    attended(t.sqlite, "t1", 50, EARLIER);
    t.sqlite.run(
      `INSERT INTO topic_attention (topic_id, slot, vote, participants, content_type, significance,
         novelty, credibility, resonance, actionability, score, provider, model, at)
       VALUES ('t1', ?1, 2, 3, 'research_paper', 5, 5, 5, 5, 5, 59, 'test', 'test', 0)`,
      [EARLIER],
    );
    threeSources(t, "t1");
    expect((await t.run()).formed).toEqual([]);
    // A round after the slot is not read.
    attended(t.sqlite, "t1", 80, LATER);
    expect((await t.run()).formed).toEqual([]);
  });

  test("attentionThreshold 0 turns the gate off", async () => {
    const t = setup();
    await changeSettings(t.orm, NOW, { attentionThreshold: 0 });
    t.topic("t1", { attention: null });
    threeSources(t, "t1");
    expect((await t.run()).formed).toEqual(["t1"]);
  });

  test("the threshold comes from settings", async () => {
    const t = setup();
    await changeSettings(t.orm, NOW, { waveThreshold: 2 });
    t.topic("t1");
    t.echo("e1", "t1", "hn", T);
    t.echo("e2", "t1", "lobsters", T);
    expect((await t.run()).formed).toEqual(["t1"]);
  });

  test("a flat wave and an old echo topic with no recent echo get no new point", async () => {
    const t = setup();
    t.topic("flat", { state: "flat", formedAt: T - 20 * DAY, wentFlatAt: T - 10 * DAY });
    threeSources(t, "flat", T - 20 * DAY);
    t.topic("old");
    t.echo("o1", "old", "hn", T - 8 * DAY, EARLIER);
    expect(await t.run()).toEqual({ topics: 0, up: 0, formed: [], wentFlat: [] });
    expect(t.points()).toEqual([]);
  });
});

describe("inputs", () => {
  test("a topic whose only echo is from a later slot gets no point", async () => {
    const t = setup();
    t.topic("t1");
    t.echo("future", "t1", "hn", T - HOUR, LATER);
    expect(await t.run()).toEqual({ topics: 0, up: 0, formed: [], wentFlat: [] });
  });

  test("merged topics and echoes from later slots are left out", async () => {
    const t = setup();
    t.topic("gone", { mergedInto: "t1" });
    t.echo("g1", "gone", "hn", T);
    t.topic("t1");
    t.echo("e1", "t1", "hn", T);
    t.echo("e2", "t1", "lobsters", T);
    t.echo("future", "t1", "github", T + HOUR, LATER);
    expect(await t.run()).toEqual({ topics: 1, up: 0, formed: [], wentFlat: [] });
    expect(t.points()).toMatchObject([{ topic_id: "t1", source_count: 2, echo_count: 2 }]);
  });

  test("an imported topic is left alone, even with recent echoes from three groups (ADR 0029)", async () => {
    const t = setup();
    t.topic("old", { state: "flat", formedAt: T - 10 * DAY, wentFlatAt: T - DAY });
    t.sqlite.run("UPDATE topics SET imported_from = 'pre-1.0' WHERE id = 'old'");
    threeSources(t, "old");
    expect(await t.run()).toEqual({ topics: 0, up: 0, formed: [], wentFlat: [] });
    expect(t.points()).toEqual([]);
    expect(t.topicRows()).toEqual([
      { id: "old", state: "flat", formed_at: T - 10 * DAY, went_flat_at: T - DAY },
    ]);
  });

  test("ranks up topics by height, highest first; echo topics have none", async () => {
    const t = setup();
    t.topic("low");
    threeSources(t, "low", T - 2 * DAY);
    t.topic("high");
    threeSources(t, "high", T);
    t.topic("echo");
    t.echo("q", "echo", "hn", T);
    const out = await t.run();
    expect(out.up).toBe(2);
    expect(t.points().map((p) => [p.topic_id, p.rank])).toEqual([
      ["echo", null],
      ["high", 1],
      ["low", 2],
    ]);
  });

  test("more topics than one write chunk", async () => {
    const t = setup();
    for (let i = 0; i < 1_201; i++) {
      const id = `t${String(i).padStart(4, "0")}`;
      t.topic(id);
      t.echo(`${id}-a`, id, "hn", T);
    }
    expect((await t.run()).topics).toBe(1_201);
    expect(t.points()).toHaveLength(1_201);
  });
});

describe("re-running", () => {
  test("the next slot moves on: no new formed or flat ids, heights decay", async () => {
    const t = setup();
    t.topic("t1");
    threeSources(t, "t1");
    await t.run();
    const next = "20261119T0600";
    const out = await t.run(next, NOW + HOUR);
    expect(out).toEqual({ topics: 1, up: 1, formed: [], wentFlat: [] });
    const [now] = t.points(next);
    const [before] = t.points();
    expect(now?.height).toBeLessThan(before?.height ?? 0);
  });
});

describe("echo points only on change (#449)", () => {
  const NEXT = "20261119T0600";
  const AFTER = "20261119T0700";

  test("an echo topic with the same counts gets no new point; new counts get one", async () => {
    const t = setup();
    t.topic("e");
    t.echo("e1", "e", "hn", T + 60_000);
    t.topic("w");
    threeSources(t, "w");
    await t.run();
    expect(t.points().map((p) => p.topic_id)).toEqual(["e", "w"]);

    // Nothing new for `e`: the wave gets its point, the echo topic none.
    expect(await t.run(NEXT, NOW + HOUR)).toEqual({ topics: 1, up: 1, formed: [], wentFlat: [] });
    expect(t.points(NEXT).map((p) => p.topic_id)).toEqual(["w"]);

    // A second echo from another group: the counts change, so a point.
    t.echo("e2", "e", "lobsters", slotStart(AFTER) + 60_000, AFTER);
    await t.run(AFTER, NOW + 2 * HOUR);
    expect(t.points(AFTER).map((p) => [p.topic_id, p.state, p.source_count, p.echo_count])).toEqual(
      [
        ["e", "echo", 2, 2],
        ["w", "up", 3, 3],
      ],
    );
  });

  test("an echo topic's latest point keeps its current counts", async () => {
    const t = setup();
    t.topic("e");
    t.echo("e1", "e", "hn", T + 60_000);
    await t.run();
    await t.run(NEXT, NOW + HOUR);
    const latest = t.sqlite
      .query(
        "SELECT slot, source_count, echo_count FROM wave_points WHERE topic_id = 'e' ORDER BY slot DESC LIMIT 1",
      )
      .get();
    expect(latest).toEqual({ slot: SLOT, source_count: 1, echo_count: 1 });
  });

  test("a retry after a skip skips again, and writes the same rows", async () => {
    const t = setup();
    t.topic("e");
    t.echo("e1", "e", "hn", T + 60_000);
    await t.run();
    const first = await t.run(NEXT, NOW + HOUR);
    const rows = t.allPoints();
    expect(await t.run(NEXT, NOW + HOUR + 30 * 60_000)).toEqual(first);
    expect(t.allPoints()).toEqual(rows);
    expect(t.points(NEXT)).toEqual([]);
  });
});
