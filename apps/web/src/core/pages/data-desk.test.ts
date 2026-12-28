import { describe, expect, test } from "bun:test";
import { bars, type DeskRow, filterRows, measureOf, pivot, sortRows, weekOf } from "./data-desk.ts";

const row = (slug: string, over: Partial<DeskRow>): DeskRow => ({
  slug,
  title: slug,
  lang: "en",
  href: `/topic/${slug}`,
  category: null,
  peak: 10,
  day: "2026-11-16",
  sources: 3,
  echoes: 5,
  formed: true,
  ...over,
});

const ROWS: DeskRow[] = [
  row("chip", { title: "Chipmaker board", category: "policy-business", peak: 80, echoes: 31 }),
  row("bank", { title: "Six banks offline", category: "security", peak: 40, day: "2026-11-17" }),
  row("agent", { title: "Agent registry opens", category: "agents", peak: 40, day: "2026-11-23" }),
  row("taxi", { title: "Robotaxi permit", peak: 12, day: "2026-11-24", formed: false }),
];

describe("the data page's filters", () => {
  test("an empty filter keeps every row in the order given", () => {
    expect(filterRows(ROWS, {})).toEqual(ROWS);
    expect(filterRows(ROWS, { categories: [], query: "  " })).toEqual(ROWS);
  });

  test("days are both included; a category list may name the waves with none", () => {
    const slugs = (rows: DeskRow[]) => rows.map((r) => r.slug);
    expect(slugs(filterRows(ROWS, { from: "2026-11-17", to: "2026-11-23" }))).toEqual([
      "bank",
      "agent",
    ]);
    expect(slugs(filterRows(ROWS, { categories: ["security", null] }))).toEqual(["bank", "taxi"]);
    expect(slugs(filterRows(ROWS, { formedOnly: true }))).toEqual(["chip", "bank", "agent"]);
  });

  test("every word of the query is in the title, case ignored", () => {
    expect(filterRows(ROWS, { query: "BANKS six" }).map((r) => r.slug)).toEqual(["bank"]);
    expect(filterRows(ROWS, { query: "banks chip" })).toEqual([]);
  });
});

describe("the data page's order", () => {
  test("numbers from the largest down, a tie by slug; titles from A up", () => {
    expect(sortRows(ROWS, "peak").map((r) => r.slug)).toEqual(["chip", "agent", "bank", "taxi"]);
    expect(sortRows(ROWS, "peak", true).map((r) => r.slug)).toEqual([
      "taxi",
      "agent",
      "bank",
      "chip",
    ]);
    expect(sortRows(ROWS, "title").map((r) => r.slug)).toEqual(["agent", "chip", "taxi", "bank"]);
    expect(sortRows(ROWS, "day").map((r) => r.slug)).toEqual(["taxi", "agent", "bank", "chip"]);
  });

  test("the order does not depend on the order given", () => {
    expect(sortRows([...ROWS].reverse(), "echoes")).toEqual(sortRows(ROWS, "echoes"));
  });
});

describe("the data page's bars and cross table", () => {
  test("a week is named by its Monday", () => {
    expect(weekOf("2026-11-16")).toBe("2026-11-16");
    expect(weekOf("2026-11-22")).toBe("2026-11-16");
    expect(weekOf("2026-11-23")).toBe("2026-11-23");
  });

  test("a measure counts, sums, or for the peak takes the tallest", () => {
    expect(measureOf(ROWS, "waves")).toBe(4);
    expect(measureOf(ROWS, "echoes")).toBe(46);
    expect(measureOf(ROWS, "peak")).toBe(80);
    expect(measureOf([], "peak")).toBe(0);
  });

  test("bars follow the categories' order, the waves with none last", () => {
    expect(bars(ROWS, "category", "waves", ["agents", "security"])).toEqual([
      { key: "agents", value: 1 },
      { key: "security", value: 1 },
      { key: "policy-business", value: 1 },
      { key: null, value: 1 },
    ]);
    expect(bars(ROWS, "week", "peak")).toEqual([
      { key: "2026-11-16", value: 80 },
      { key: "2026-11-23", value: 40 },
    ]);
  });

  test("the cross table's cells, row totals and column totals", () => {
    const table = pivot(ROWS, "category", "week", "waves", ["agents"]);
    expect(table.columns).toEqual(["2026-11-16", "2026-11-23"]);
    expect(table.rows).toEqual([
      { key: "agents", cells: [0, 1], total: 1 },
      { key: "policy-business", cells: [1, 0], total: 1 },
      { key: "security", cells: [1, 0], total: 1 },
      { key: null, cells: [0, 1], total: 1 },
    ]);
    expect(table.totals).toEqual([2, 2]);
    expect(table.total).toBe(4);
  });

  test("no rows give an empty table", () => {
    expect(pivot([], "category", "day", "echoes")).toEqual({
      columns: [],
      rows: [],
      totals: [],
      total: 0,
    });
  });
});
