import { describe, expect, test } from "bun:test";
import { HOUR, rankByRise, riseScores } from "./index.ts";

const T = Date.UTC(2026, 11, 21, 12);
const at = (hoursAgo: number) => T - hoursAgo * HOUR;
const hourly = (from: number) => Array.from({ length: from + 1 }, (_, i) => at(from - i));

describe("riseScores (owner, 2026-12-21)", () => {
  test("the largest gain over the window, each run against the run 24 hours before", () => {
    const points = [
      // a: 40 a day ago, 60 now: gained 20. Earlier it gained 30 (10 -> 40).
      { at: at(48), topicId: "a", heat: 10 },
      { at: at(24), topicId: "a", heat: 40 },
      { at: at(0), topicId: "a", heat: 60 },
      // b: tall and flat: 100 then and now.
      { at: at(24), topicId: "b", heat: 100 },
      { at: at(0), topicId: "b", heat: 100 },
      // c: new this hour, scores its whole heat.
      { at: at(0), topicId: "c", heat: 25 },
    ];
    const scores = riseScores(points, hourly(48), T, 24);
    expect(scores.get("a")).toBe(20);
    expect(scores.get("b")).toBe(0);
    expect(scores.get("c")).toBe(25);
  });

  test("the best run in the window counts, not only the last", () => {
    const points = [
      { at: at(30), topicId: "a", heat: 10 },
      { at: at(6), topicId: "a", heat: 80 },
      { at: at(0), topicId: "a", heat: 50 },
    ];
    // At 6 hours ago: 80 - 10 (the run 24 hours before it, 30 hours ago) = 70.
    expect(riseScores(points, hourly(48), T, 24).get("a")).toBe(70);
  });

  test("a missing run 24 hours earlier compares with the latest run before it", () => {
    const runs = hourly(48).filter((r) => r !== at(24));
    const points = [
      { at: at(25), topicId: "a", heat: 50 },
      { at: at(0), topicId: "a", heat: 60 },
    ];
    expect(riseScores(points, runs, T, 24).get("a")).toBe(10);
  });

  test("runs outside the window do not score", () => {
    const points = [{ at: at(30), topicId: "old", heat: 90 }];
    expect(riseScores(points, hourly(48), T, 24).has("old")).toBe(false);
  });
});

describe("rankByRise", () => {
  test("waves only, by rise, then heat, then id", () => {
    const events = [
      { event: "b", state: "wave", heat: 100 },
      { event: "a", state: "wave", heat: 60 },
      { event: "e", state: "ebb", heat: 90 },
      { event: "c", state: "wave", heat: 25 },
      { event: "d", state: "wave", heat: 30 },
    ];
    const scores = new Map([
      ["a", 20],
      ["b", 0],
      ["c", 25],
      ["d", 25],
      ["e", 90],
    ]);
    expect(rankByRise(events, scores).map((e) => e.event)).toEqual(["d", "c", "a", "b"]);
  });
});
