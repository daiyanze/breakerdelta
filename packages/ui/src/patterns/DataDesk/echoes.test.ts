import { describe, expect, test } from "bun:test";
import {
  companyBars,
  type DeskEcho,
  daySpan,
  decode,
  filterEchoes,
  groupBars,
  lags,
  shifts,
  sparks,
  spreads,
  steps,
  warmth,
} from "./echoes.ts";

/** An echo `hours` after the start of the 19th (or of `day`). */
function echo(
  slug: string,
  group: string,
  hours: number,
  day = "2026-11-19",
  companies: readonly string[] = [],
): DeskEcho {
  return { slug, group, at: 1000 + hours * 60, day, companies };
}

describe("the data page's echoes", () => {
  test("decode: names by index; a row that names nothing is left out", () => {
    expect(
      decode({
        slugs: ["a", "b"],
        groups: [{ id: "g", name: "G" }],
        days: ["2026-11-19"],
        companies: [
          { id: "one", name: "One" },
          { id: "two", name: "Two" },
        ],
        rows: [
          [1, 0, 60, 0, [1, 0, 5]],
          [0, 0, 30, 0],
          [2, 0, 30, 0],
          [0, 1, 30, 0],
          [0, 0, 30, 1],
        ],
      }),
    ).toEqual([
      { slug: "b", group: "g", at: 60, day: "2026-11-19", companies: ["two", "one"] },
      { slug: "a", group: "g", at: 30, day: "2026-11-19", companies: [] },
    ]);
  });

  test("filterEchoes: by wave, by day and by group; no group chosen is every group", () => {
    const all = [
      echo("a", "g", 0, "2026-11-18"),
      echo("a", "h", 1),
      echo("b", "g", 2),
      echo("b", "h", 3, "2026-11-20"),
    ];
    expect(filterEchoes(all, {})).toEqual(all);
    expect(filterEchoes(all, { groups: [] })).toEqual(all);
    expect(filterEchoes(all, { slugs: new Set(["a"]) }).length).toBe(2);
    expect(filterEchoes(all, { from: "2026-11-19", to: "2026-11-19" })).toEqual([
      all[1],
      all[2],
    ] as DeskEcho[]);
    expect(filterEchoes(all, { groups: ["h"] }).map((e) => e.slug)).toEqual(["a", "b"]);
  });

  test("groupBars: echoes and stories per group, the most echoes first, then by name", () => {
    expect(
      groupBars([echo("a", "g", 0), echo("a", "g", 1), echo("b", "h", 0), echo("c", "f", 0)]),
    ).toEqual([
      { group: "g", echoes: 2, stories: 1 },
      { group: "f", echoes: 1, stories: 1 },
      { group: "h", echoes: 1, stories: 1 },
    ]);
  });

  test("lags: the median hours behind a story's first echo, over stories two groups reported", () => {
    const echoes = [
      // g is first three times and four hours late once; h follows by 2, 4, 6 hours and leads once.
      echo("a", "g", 0),
      echo("a", "h", 2),
      echo("b", "g", 0),
      echo("b", "h", 4),
      echo("c", "g", 0),
      echo("c", "g", 1),
      echo("c", "h", 6),
      echo("d", "h", 0),
      echo("d", "g", 4),
      // A story one group reported says nothing of who was early.
      echo("e", "g", 9),
    ];
    expect(lags(echoes, 4)).toEqual([
      { group: "g", hours: 0, stories: 4 },
      { group: "h", hours: 3, stories: 4 },
    ]);
    // A group with fewer stories than asked is left out.
    expect(lags(echoes, 5)).toEqual([]);
    expect(lags([], 1)).toEqual([]);
  });

  test("steps and warmth: the share of the first days' echoes in each step", () => {
    expect(steps(24, 6)).toEqual([0, 6, 12, 18]);
    const shares = warmth(
      [
        echo("a", "g", 0),
        echo("a", "h", 5),
        echo("a", "f", 7),
        echo("b", "g", 10),
        // A day after the story's first: past the span, so not counted.
        echo("b", "h", 40),
      ],
      24,
      6,
    );
    expect(shares).toEqual([0.75, 0.25, 0, 0]);
    expect(warmth([], 24, 6)).toEqual([]);
  });

  test("spreads: the groups that had joined by each step, for the stories most groups reported", () => {
    const echoes = [
      echo("a", "g", 0),
      echo("a", "h", 7),
      echo("a", "f", 13),
      echo("b", "g", 0),
      echo("b", "h", 1),
      echo("c", "g", 0),
    ];
    expect(spreads(echoes, 4, 18, 6)).toEqual([
      { slug: "a", joined: [1, 2, 3], groups: 3 },
      { slug: "b", joined: [2, 2, 2], groups: 2 },
    ]);
    expect(spreads(echoes, 1, 18, 6).map((s) => s.slug)).toEqual(["a"]);
  });

  test("sparks and daySpan: a wave's echoes on every day of the span", () => {
    const days = daySpan(["2026-11-30", "2026-12-02", "2026-11-30"]);
    expect(days).toEqual(["2026-11-30", "2026-12-01", "2026-12-02"]);
    expect(daySpan([])).toEqual([]);
    const counted = sparks(
      [
        echo("a", "g", 0, "2026-11-30"),
        echo("a", "h", 1, "2026-12-02"),
        echo("a", "f", 2, "2026-12-02"),
        echo("b", "g", 0, "2026-11-01"),
      ],
      days,
    );
    expect(counted.get("a")).toEqual([1, 0, 2]);
    expect(counted.has("b")).toBe(false);
  });

  test("filterEchoes: by company; an echo that names one of the chosen stays", () => {
    const all = [
      echo("a", "g", 0, "2026-11-19", ["one"]),
      echo("a", "g", 1, "2026-11-19", ["one", "two"]),
      echo("b", "g", 2),
    ];
    expect(filterEchoes(all, { companies: ["two"] })).toEqual([all[1] as DeskEcho]);
    expect(filterEchoes(all, { companies: [] })).toEqual(all);
  });

  test("companyBars: an echo counts for each company it names; the list's order breaks a tie", () => {
    const all = [
      echo("a", "g", 0, "2026-11-19", ["one"]),
      echo("a", "g", 1, "2026-11-19", ["one", "two"]),
      echo("b", "g", 2, "2026-11-19", ["two", "three"]),
      echo("b", "g", 3),
    ];
    expect(companyBars(all, ["two", "one"])).toEqual([
      { company: "two", echoes: 2, stories: 2 },
      { company: "one", echoes: 2, stories: 1 },
      { company: "three", echoes: 1, stories: 1 },
    ]);
    expect(companyBars([])).toEqual([]);
  });

  test("shifts: the last 7 days against the 7 before; older echoes and later ones are not counted", () => {
    const all = [
      echo("a", "g", 0, "2026-11-19", ["one"]),
      echo("a", "g", 0, "2026-11-13", ["one", "two"]),
      echo("a", "g", 0, "2026-11-12", ["two"]),
      echo("a", "g", 0, "2026-11-06", ["two", "three"]),
      echo("a", "g", 0, "2026-11-05", ["four"]),
      echo("a", "g", 0, "2026-11-20", ["four"]),
    ];
    expect(shifts(all, "2026-11-19")).toEqual([
      { company: "one", was: 0, now: 2 },
      { company: "two", was: 2, now: 1 },
      { company: "three", was: 1, now: 0 },
    ]);
    expect(shifts(all, "2026-11-19", ["two"])[0]?.company).toBe("two");
    expect(shifts([], "2026-11-19")).toEqual([]);
  });
});
