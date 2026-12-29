import { describe, expect, test } from "bun:test";
import {
  change24h,
  countIndependentSources,
  type EchoLike,
  mergedTopicStatus,
  type SummaryCandidate,
  selectForSummary,
  slotId,
  slotStart,
  summaryDue,
  type TopicStatus,
} from "./index.ts";

const T0 = Date.UTC(2026, 11, 1, 9, 0, 0);
const HOUR = 3_600_000;
const echo = (id: string, groupId: string, heat = 0, firstSeenAt = T0): EchoLike => ({
  id,
  groupId,
  heat,
  firstSeenAt,
});

describe("independent sources", () => {
  test("many echoes from one group count as one source", () => {
    const echoes = [echo("a", "official_blogs"), echo("b", "official_blogs")];
    expect(countIndependentSources(echoes)).toBe(1);
  });
});

describe("run slots", () => {
  test("slot id is stable inside an interval and valid as an instance id", () => {
    expect(slotId(T0, 60)).toBe("20261201T0900");
    expect(slotId(T0 + 59 * 60_000, 60)).toBe("20261201T0900");
    expect(slotId(T0 + 60 * 60_000, 60)).toBe("20261201T1000");
    expect(slotId(T0 + 20 * 60_000, 15)).toBe("20261201T0915");
    expect(slotId(T0, 60)).toMatch(/^[a-zA-Z0-9_][a-zA-Z0-9-_]*$/);
  });
});

describe("merged topic status (#77)", () => {
  const echo: TopicStatus = { state: "echo", formedAt: null, wentFlatAt: null };
  const statuses: TopicStatus[] = [
    echo,
    { state: "up", formedAt: 100, wentFlatAt: null },
    { state: "up", formedAt: 300, wentFlatAt: null },
    { state: "flat", formedAt: 50, wentFlatAt: 400 },
    { state: "flat", formedAt: 200, wentFlatAt: 600 },
  ];

  test("keeps the earlier formation date, whichever side it was on", () => {
    const early: TopicStatus = { state: "flat", formedAt: 100, wentFlatAt: 500 };
    const late: TopicStatus = { state: "up", formedAt: 300, wentFlatAt: null };
    const want: TopicStatus = { state: "up", formedAt: 100, wentFlatAt: null };
    expect(mergedTopicStatus(late, early)).toEqual(want);
    expect(mergedTopicStatus(early, late)).toEqual(want);
  });

  test("two echo topics give an echo topic", () => {
    expect(mergedTopicStatus(echo, echo)).toEqual(echo);
  });

  test("two flat waves stay flat, from the later flat date", () => {
    expect(mergedTopicStatus(statuses[3] as TopicStatus, statuses[4] as TopicStatus)).toEqual({
      state: "flat",
      formedAt: 50,
      wentFlatAt: 600,
    });
  });

  test("properties over every pair: symmetric, earliest formation, a wave when either was", () => {
    for (const a of statuses) {
      for (const b of statuses) {
        const m = mergedTopicStatus(a, b);
        expect(mergedTopicStatus(b, a)).toEqual(m);
        const formed = [a.formedAt, b.formedAt].filter((t): t is number => t !== null);
        expect(m.formedAt).toBe(formed.length === 0 ? null : Math.min(...formed));
        expect(m.state === "echo").toBe(formed.length === 0);
        expect(m.state === "up").toBe(a.state === "up" || b.state === "up");
        expect(m.wentFlatAt === null).toBe(m.state !== "flat");
      }
    }
  });
});

describe("rising", () => {
  test("change24h is the percent change from the base; null without a base above 0", () => {
    expect(change24h(150, 100)).toBe(50);
    expect(change24h(50, 100)).toBe(-50);
    expect(change24h(100, 100)).toBe(0);
    expect(change24h(10, null)).toBeNull();
    expect(change24h(10, 0)).toBeNull();
    expect(change24h(10, -5)).toBeNull();
    expect(change24h(10, Number.NaN)).toBeNull();
  });
});

describe("slot start", () => {
  test("is the start of the slot slotId names", () => {
    for (const interval of [15, 60, 180]) {
      for (const offset of [0, 7 * 60_000, 59 * 60_000, 25 * HOUR]) {
        const slot = slotId(T0 + offset, interval);
        expect(slotId(slotStart(slot), interval)).toBe(slot);
        expect(slotStart(slot)).toBeLessThanOrEqual(T0 + offset);
      }
    }
    expect(slotStart("20261201T0900")).toBe(T0);
  });

  test("refuses anything that is not a slot id", () => {
    for (const bad of ["", "20261201", "20261301T0900", "20261131T0900", "20261201T2400", "x"]) {
      expect(() => slotStart(bad)).toThrow("not a slot id");
    }
  });
});

describe("summary due", () => {
  test("a wave with no published summary is due as formed", () => {
    expect(summaryDue({ published: false, newEchoes: 0 }, 5)).toBe("formed");
    expect(summaryDue({ published: false, newEchoes: 9 }, 5)).toBe("formed");
  });

  test("after a summary, due as new_echoes once rewriteAfterNewEchoes echoes are new", () => {
    expect(summaryDue({ published: true, newEchoes: 3 }, 4)).toBeNull();
    expect(summaryDue({ published: true, newEchoes: 4 }, 4)).toBe("new_echoes");
    expect(summaryDue({ published: true, newEchoes: 9 }, 4)).toBe("new_echoes");
    // A threshold below 1 still needs one new echo.
    expect(summaryDue({ published: true, newEchoes: 0 }, 0)).toBeNull();
    expect(summaryDue({ published: true, newEchoes: 1 }, 0)).toBe("new_echoes");
  });
});

describe("select for summary", () => {
  const c = (id: string, height: number): SummaryCandidate => ({ id, height, reason: "formed" });
  const ids = (r: ReturnType<typeof selectForSummary>) => ({
    selected: r.selected.map((x) => x.id),
    waiting: r.waiting.map((x) => x.id),
  });

  test("highest first when nothing waited, ties by id, cut at the budget", () => {
    const all = [c("t2", 5), c("t3", 9), c("t1", 5), c("t4", 1)];
    const expected = { selected: ["t3", "t1", "t2"], waiting: ["t4"] };
    expect(ids(selectForSummary(all, 3))).toEqual(expected);
    expect(ids(selectForSummary([...all].reverse(), 3))).toEqual(expected);
    expect(ids(selectForSummary(all, 0))).toEqual({
      selected: [],
      waiting: ["t3", "t1", "t2", "t4"],
    });
    expect(ids(selectForSummary(all, 10))).toEqual({
      selected: ["t3", "t1", "t2", "t4"],
      waiting: [],
    });
  });

  test("topics that waited go first, in the order they waited, whatever their heights", () => {
    const r = selectForSummary([c("new", 100), c("b", 1), c("a", 2)], 2, ["b", "gone", "a"]);
    expect(ids(r)).toEqual({ selected: ["b", "a"], waiting: ["new"] });
  });

  test("topics over budget are selected in the next run, before topics newly due then", () => {
    const run1 = selectForSummary([c("a", 4), c("b", 3), c("c", 2), c("d", 1)], 3);
    expect(ids(run1).waiting).toEqual(["d"]);
    const run2 = selectForSummary([c("d", 1), c("e", 99)], 1, ids(run1).waiting);
    expect(ids(run2).selected).toEqual(["d"]);
  });

  test("a topic selected last run that is due again goes with the others, by height", () => {
    // `failed` was selected last run and its attempt was discarded; `low` waited.
    const r = selectForSummary([c("failed", 99), c("low", 1), c("new", 50)], 2, ["low"]);
    expect(ids(r)).toEqual({ selected: ["low", "failed"], waiting: ["new"] });
  });

  test("first summaries go before rewrites, even rewrites that waited or stand higher", () => {
    const rw = (id: string, height: number): SummaryCandidate => ({
      id,
      height,
      reason: "new_echoes",
    });
    const r = selectForSummary(
      [rw("old", 99), rw("waited", 50), c("low", 1), c("mid", 5), c("queued", 2)],
      3,
      ["waited", "queued"],
    );
    expect(ids(r)).toEqual({ selected: ["queued", "mid", "low"], waiting: ["waited", "old"] });
    // With room left, rewrites follow in the usual order: waited first, then by height.
    const all = selectForSummary([rw("old", 99), rw("waited", 50), c("low", 1)], 3, ["waited"]);
    expect(ids(all).selected).toEqual(["low", "waited", "old"]);
  });

  test("a backlog drains in the order it built up, ahead of higher new topics", () => {
    // Every run, six new topics higher than every waiting one become due; five fit.
    let waited: string[] = [];
    for (let run = 0; run < 12; run++) {
      const fresh = [0, 1, 2, 3, 4, 5].map((i) => c(`r${run}-${i}`, 1000 + run * 10 + i));
      const r = ids(selectForSummary([...fresh, ...waited.map((id) => c(id, 0))], 5, waited));
      const newOrder = fresh.map((x) => x.id).reverse();
      const queue = [...waited, ...newOrder];
      expect(r).toEqual({ selected: queue.slice(0, 5), waiting: queue.slice(5) });
      waited = r.waiting;
    }
    expect(waited.length).toBe(12);
  });

  test("the result never depends on input order", () => {
    const all = [c("a", 3), c("b", 3), c("c", 7), c("d", 0), c("e", 7)];
    for (let shift = 0; shift < all.length; shift++) {
      const input = [...all.slice(shift), ...all.slice(0, shift)];
      for (const budget of [0, 1, 3, 5]) {
        expect(selectForSummary(input, budget, ["d", "b"])).toEqual(
          selectForSummary(all, budget, ["d", "b"]),
        );
      }
    }
  });
});
