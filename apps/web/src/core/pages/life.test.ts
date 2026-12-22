import { describe, expect, test } from "bun:test";
import type { TopicPage } from "@bd/contracts";
import { translator } from "../strings/index.ts";
import { moments, waveLife } from "./life.ts";

// #126: what the topic page tells the life-of-a-wave chart.

const HOUR = 3_600_000;
const at = (iso: string, hours = 0) => new Date(Date.parse(iso) + hours * HOUR).toISOString();
const plain = (text: string) => text.replaceAll(" ", " ");

function topic(change: {
  from?: string;
  heights?: readonly number[];
  every?: number;
  annotations?: TopicPage["history"]["annotations"];
  formedAt?: string;
  peak?: { height: number; at: string };
  state?: TopicPage["state"];
  sourceCount?: number;
  clippings?: TopicPage["clippings"];
}) {
  const from = change.from ?? "2026-11-12T09:00:00Z";
  const heights = change.heights ?? [60, 90, 80];
  const every = change.every ?? 1;
  const points = heights.map((height, i) => ({
    slot: "20261112T0900",
    at: at(from, i * every),
    height,
  }));
  const top = heights.indexOf(Math.max(...heights));
  return {
    formedAt: change.formedAt ?? from,
    peak: change.peak ?? { height: heights[top] as number, at: at(from, top * every) },
    history: { points, annotations: change.annotations ?? [] },
    state: change.state ?? ("up" as const),
    sourceCount: change.sourceCount ?? 0,
    clippings: change.clippings ?? [],
  };
}

type Topic = ReturnType<typeof topic>;
const life = (t: Topic, opts: { timeZone?: string; lang?: "en" | "zh" | "ja" } = {}) =>
  waveLife(t, {
    timeZone: opts.timeZone ?? "Asia/Tokyo",
    t: translator(opts.lang ?? "en"),
  });
const told = (t: Topic) => life(t).events.map((e) => `${plain(e.time)} ${e.what}`);

describe("the moments", () => {
  test("the annotations' own, and the forming and the peak the topic has in fields", () => {
    const t = topic({
      annotations: [{ at: "2026-11-12T10:30:00Z", kind: "summary" }],
    });
    expect(told(t)).toEqual([
      "Nov 12, 18:00 became a wave",
      "Nov 12, 19:00 high water, 90",
      "Nov 12, 19:30 new summary",
    ]);
  });

  test("none is added that the annotations already have", () => {
    const t = topic({
      annotations: [
        { at: "2026-11-12T08:00:00Z", kind: "formed" },
        { at: "2026-11-12T10:00:00Z", kind: "peak" },
      ],
    });
    expect(told(t)).toEqual(["Nov 12, 17:00 became a wave", "Nov 12, 19:00 high water, 90"]);
  });

  test("every kind has its words, and at one instant the forming leads", () => {
    const when = "2026-11-12T09:00:00Z";
    const kinds = ["summary", "correction", "withdrawn", "merged", "went_flat", "formed"] as const;
    const t = topic({ annotations: kinds.map((kind) => ({ at: when, kind })), heights: [60] });
    expect(life(t).events.map((e) => e.what)).toEqual([
      "became a wave",
      "new summary",
      "summary corrected",
      "summary withdrawn",
      "another topic merged in",
      "went flat",
    ]);
  });

  test("one point has no high water: it is the height it formed at", () => {
    expect(moments(topic({ heights: [126] })).map((m) => m.kind)).toEqual(["formed"]);
  });

  test("a second peak annotation shows the height of its own scan", () => {
    const t = topic({
      heights: [60, 90.4, 80, 85.6],
      annotations: [
        { at: "2026-11-12T10:00:00Z", kind: "peak" },
        { at: "2026-11-12T12:00:00Z", kind: "peak" },
      ],
    });
    expect(told(t).slice(1)).toEqual([
      "Nov 12, 19:00 high water, 90",
      "Nov 12, 21:00 high water, 86",
    ]);
  });

  test("annotations out of order come out in order", () => {
    const t = topic({
      annotations: [
        { at: "2026-11-12T11:00:00Z", kind: "correction" },
        { at: "2026-11-12T09:30:00Z", kind: "summary" },
      ],
    });
    expect(life(t).events.map((e) => e.what)).toEqual([
      "became a wave",
      "new summary",
      "high water, 90",
      "summary corrected",
    ]);
  });
});

describe("what the mark says", () => {
  const clip = (group: string, hours: number) =>
    ({
      groupId: group,
      groupName: group.toUpperCase(),
      firstSeenAt: at("2026-11-12T09:00:00Z", hours),
    }) as TopicPage["clippings"][number];
  const says = (t: Topic, lang: "en" | "zh" | "ja" = "en") =>
    life(t, { lang }).points.map((p) => p.says);
  const heights = [60, 70, 90, 80, 75];

  test("the sources there were by then and the latest, a moment at the scan that saw it, the peak", () => {
    const t = topic({
      heights,
      sourceCount: 3,
      clippings: [clip("b", 0.5), clip("a", -1), clip("a", 0.7), clip("c", 3.5)],
    });
    expect(says(t)).toEqual([
      "became a wave",
      "2 sources, the latest is B",
      "at its peak",
      "3 sources, the latest is C",
      "3 sources, the latest is C",
    ]);
    expect(says(t, "zh").at(-1)).toBe("3 个来源，最近加入的是 C");
    expect(says(t, "ja").at(-1)).toBe("ソース 3、最後に加わったのは C");
  });

  test("the last scan says its sources even when it is the peak or saw a moment", () => {
    const t = topic({ heights: [60, 90], sourceCount: 1, clippings: [clip("a", -1)] });
    expect(says(t)).toEqual(["became a wave", "1 source: A"]);
  });

  test("no number when the clippings do not add up to the topic's sources", () => {
    const t = topic({ heights: [60, 90, 80], sourceCount: 7, clippings: [clip("a", -1)] });
    expect(says(t).at(-1)).toBe("Latest to join: A");
    expect(says(topic({ heights: [60], sourceCount: 7 }))).toEqual([undefined]);
  });

  test("a wave that is up starts now; one that is over starts at its peak", () => {
    const up = life(topic({}));
    expect(up.start).toBe("2026-11-12T11:00:00.000Z");
    expect(plain(up.points.at(-1)?.time ?? "")).toBe("Now, Nov 12, 20:00");
    const flat = life(topic({ state: "flat" }));
    expect([flat.start, flat.flat]).toEqual(["2026-11-12T10:00:00.000Z", true]);
    expect(plain(flat.points.at(-1)?.time ?? "")).toBe("Nov 12, 20:00");
  });
});

describe("the text alternative", () => {
  test("the summary names the first, the highest and the last height and when", () => {
    expect(plain(life(topic({})).summary)).toBe(
      "Wave height from Nov 12, 18:00 to Nov 12, 20:00: 60 at the first scan, 90 at high water on Nov 12, 19:00, 80 at the last scan.",
    );
    expect(plain(life(topic({ heights: [126] })).summary)).toBe(
      "Wave height at the one scan so far, Nov 12, 18:00: 126.",
    );
  });

  test("the table has every scan while there are few", () => {
    const { table } = life(topic({ heights: Array.from({ length: 24 }, (_, i) => i + 0.4) }));
    expect(table.head).toEqual(["Scan", "Height"]);
    expect(table.rows).toHaveLength(24);
    expect(table.rows[1]?.map(plain)).toEqual(["Nov 12, 19:00", "1"]);
  });

  test("and every day's highest, lowest and last height when there are many", () => {
    const { table } = life(topic({ heights: Array.from({ length: 30 }, (_, i) => 10 + i) }));
    expect(table.head).toEqual(["Day", "Highest", "Lowest", "At the day's last scan"]);
    expect(table.rows.map((r) => r.map(plain))).toEqual([
      ["Nov 12", "15", "10", "15"],
      ["Nov 13", "39", "16", "39"],
    ]);
  });

  test("a year of hourly scans: a row a day, every peak in it", () => {
    const heights = Array.from({ length: 8761 }, (_, i) => (i === 5000 ? 400 : 10 + (i % 24)));
    const { table, points } = life(topic({ heights }));
    expect(points).toHaveLength(8761);
    expect(table.rows).toHaveLength(366);
    expect(table.rows.some((r) => r[1] === "400")).toBe(true);
  });
});

test("Chinese and Japanese have their own words for all of it", () => {
  const t = topic({ annotations: [{ at: "2026-11-12T10:30:00Z", kind: "correction" }] });
  expect(life(t, { lang: "zh" }).events.map((e) => `${e.time} ${e.what}`)).toEqual([
    "11月12日 18:00 成浪",
    "11月12日 19:00 满潮，90",
    "11月12日 19:30 摘要更正",
  ]);
  expect(life(t, { lang: "ja" }).events.map((e) => `${e.time} ${e.what}`)).toEqual([
    "11月12日 18:00 波になる",
    "11月12日 19:00 満潮、90",
    "11月12日 19:30 要約の訂正",
  ]);
});
