import { describe, expect, test } from "bun:test";
import {
  heatPercentiles,
  type LaunchCandidate,
  pickLaunches,
} from "../../../packages/queries/src/launches.ts";

const c = (over: Partial<LaunchCandidate> & { id: string }): LaunchCandidate => ({
  topicId: null,
  groupId: "producthunt",
  url: `https://example.com/${over.id}`,
  lang: "en",
  title: `title ${over.id}`,
  firstSeenAt: 1_000,
  heat: null,
  reach: 1,
  ...over,
});

describe("heat percentiles (the new launches lane (新品))", () => {
  test("ranks within the group, ties counting half; no count is the middle", () => {
    const p = heatPercentiles([
      c({ id: "a", groupId: "hackernews", heat: 10 }),
      c({ id: "b", groupId: "hackernews", heat: 50 }),
      c({ id: "c", groupId: "hackernews", heat: 50 }),
      c({ id: "d", groupId: "hackernews", heat: 90 }),
      c({ id: "e", groupId: "github", heat: 5000 }),
      c({ id: "f", groupId: "producthunt", heat: null }),
    ]);
    expect(p.get("a")).toBe(0);
    expect(p.get("b")).toBe(0.5);
    expect(p.get("c")).toBe(0.5);
    expect(p.get("d")).toBe(1);
    // Alone in its group: nothing to compare with.
    expect(p.get("e")).toBe(0.5);
    expect(p.get("f")).toBe(0.5);
  });

  test("a group with big numbers does not drown one with small ones", () => {
    const picked = pickLaunches(
      [
        c({ id: "gh-low", groupId: "github", heat: 900 }),
        c({ id: "gh-high", groupId: "github", heat: 5000 }),
        c({ id: "hn-high", groupId: "hackernews", heat: 300 }),
        c({ id: "hn-low", groupId: "hackernews", heat: 20 }),
      ],
      { shown: 2, perGroup: 3 },
    );
    expect(picked.map((x) => x.id).sort()).toEqual(["gh-high", "hn-high"]);
  });
});

describe("picking launches", () => {
  test("reach first: a launch seen in two launch groups beats a hotter one in one", () => {
    const picked = pickLaunches(
      [
        c({ id: "hot", groupId: "hackernews", heat: 999, topicId: "t1" }),
        c({ id: "cold", groupId: "hackernews", heat: 1 }),
        c({ id: "both", topicId: "t2", reach: 2 }),
      ],
      { shown: 3, perGroup: 3 },
    );
    expect(picked.map((x) => x.id)).toEqual(["both", "hot", "cold"]);
  });

  test("one echo per topic, its best", () => {
    const picked = pickLaunches(
      [
        c({ id: "ph", topicId: "t", reach: 2, groupId: "producthunt" }),
        c({ id: "hn", topicId: "t", reach: 2, groupId: "hackernews", heat: 80 }),
        c({ id: "hn2", groupId: "hackernews", heat: 10 }),
      ],
      { shown: 5, perGroup: 5 },
    );
    expect(picked.map((x) => x.id)).toEqual(["hn", "hn2"]);
  });

  test("at most launchPerGroup of one group, and launchShown in all", () => {
    const many = Array.from({ length: 6 }, (_, i) => c({ id: `ph${i}`, firstSeenAt: 1_000 + i }));
    const one = c({ id: "gh", groupId: "github", firstSeenAt: 0 });
    const picked = pickLaunches([...many, one], { shown: 4, perGroup: 3 });
    // The newest three of Product Hunt, then GitHub's despite being older.
    expect(picked.map((x) => x.id)).toEqual(["ph5", "ph4", "ph3", "gh"]);
    expect(pickLaunches([...many, one], { shown: 0, perGroup: 3 })).toEqual([]);
  });

  test("the same input gives the same order", () => {
    const input = [c({ id: "b" }), c({ id: "a" }), c({ id: "c" })];
    const ids = (l: LaunchCandidate[]) => l.map((x) => x.id);
    expect(ids(pickLaunches(input, { shown: 3, perGroup: 3 }))).toEqual(["a", "b", "c"]);
    expect(ids(pickLaunches([...input].reverse(), { shown: 3, perGroup: 3 }))).toEqual([
      "a",
      "b",
      "c",
    ]);
  });
});
