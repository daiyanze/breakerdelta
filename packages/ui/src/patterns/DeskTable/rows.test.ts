import { describe, expect, test } from "bun:test";
import { type DeskTableRow, findRows } from "./rows.ts";

const rows: DeskTableRow[] = [
  {
    id: "a",
    cells: {
      at: { value: 2, text: "Monday 08:00" },
      state: { value: "Done" },
      notes: { value: "", lines: ["Did not answer: Harbour wire.", "Grouping: 8 answered"] },
    },
  },
  { id: "b", cells: { at: { value: 1, text: "Sunday 08:00" }, state: { value: "Failed" } } },
];
const ids = (by: Parameters<typeof findRows>[1]) => findRows(rows, by).map((r) => r.id);

describe("a desk table's fields", () => {
  test("every word has to be in the row, in any cell and any case", () => {
    expect(ids({ query: "" })).toEqual(["a", "b"]);
    expect(ids({ query: "harbour DONE" })).toEqual(["a"]);
    expect(ids({ query: "harbour failed" })).toEqual([]);
  });

  test("it searches what is shown, not what it sorts by", () => {
    expect(ids({ query: "sunday" })).toEqual(["b"]);
    expect(ids({ query: "2" })).toEqual([]);
  });

  test("a picked value keeps the rows that show it", () => {
    expect(ids({ query: "", column: "state", values: ["Failed"] })).toEqual(["b"]);
    expect(ids({ query: "08:00", column: "state", values: ["Done", "Failed"] })).toEqual([
      "a",
      "b",
    ]);
    expect(ids({ query: "", column: "state", values: [] })).toEqual([]);
  });
});
