/** Lead time (#677). */
import { describe, expect, test } from "bun:test";
import { leadTimes } from "./index.ts";

const T0 = Date.UTC(2026, 11, 1, 9);
const HOUR = 3_600_000;
const echo = (id: string, groupId: string, heat = 0, at = T0) => ({
  id,
  groupId,
  heat,
  firstSeenAt: at,
});

describe("lead time (issue 677)", () => {
  const MEDIA = ["tech_media", "google_news"];

  test("L1 to forming and L2 to the first media echo, from the first echo", () => {
    const list = [
      echo("a", "official_blogs", 0, T0),
      echo("b", "hn", 0, T0 + 2 * HOUR),
      echo("c", "google_news", 0, T0 + 9 * HOUR),
      echo("d", "tech_media", 0, T0 + 5 * HOUR),
    ];
    expect(leadTimes(list, T0 + 3 * HOUR, MEDIA)).toEqual({ toWave: 3 * HOUR, toMedia: 5 * HOUR });
  });

  test("null while not formed or not in the media; 0 when the media had it first", () => {
    expect(leadTimes([echo("a", "hn")], null, MEDIA)).toEqual({ toWave: null, toMedia: null });
    expect(leadTimes([echo("a", "tech_media"), echo("b", "hn", 0, T0 + HOUR)], T0, MEDIA)).toEqual({
      toWave: 0,
      toMedia: 0,
    });
    expect(leadTimes([], T0, MEDIA)).toEqual({ toWave: null, toMedia: null });
  });
});
