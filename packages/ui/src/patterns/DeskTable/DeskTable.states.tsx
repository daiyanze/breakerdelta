/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import dataDeskStates from "../DataDesk/DataDesk.states.tsx";
import DeskTable, { type DeskTableProps } from "./DeskTable.island.tsx";

// Invented scans: a clean one, one whose source did not answer, a failed one.
const words = {
  ...(dataDeskStates.states.default?.words as DeskTableProps["words"]),
  empty: "No scan yet.",
  none: "No row matches.",
};
const scan = (
  id: string,
  day: string,
  state: string,
  counts: readonly [number, number, number],
  lines: readonly string[],
): DeskTableProps["rows"][number] => ({
  id,
  cells: {
    at: { value: id, text: day },
    state: { value: state },
    groups: { value: counts[0] },
    echoes: { value: counts[1] },
    summaries: { value: counts[2] },
    notes: { value: lines.length, lines },
  },
});

const scans: DeskTableProps = {
  id: "scans",
  label: "Scans",
  columns: [
    { key: "at", label: "Started", nowrap: true },
    { key: "state", label: "State" },
    { key: "groups", label: "Groups", align: "end" },
    { key: "echoes", label: "New echoes", align: "end" },
    { key: "summaries", label: "Summaries", align: "end" },
    { key: "notes", label: "What happened" },
  ],
  rows: [
    scan("3", "2026-12-04 14:00", "Done", [24, 64, 2], ["Grouping: 8 answered, 0 failed."]),
    scan(
      "2",
      "2026-12-04 13:00",
      "Done",
      [24, 3, 0],
      ["Did not answer: Harbour wire, Ferry notices.", "Grouping: 1 answered, 3 got no answer."],
    ),
    scan("1", "2026-12-04 12:00", "Failed", [24, 21, 0], ["The run failed at step assign."]),
  ],
  search: { label: "Search", placeholder: "A source, a word" },
  choice: { column: "state", label: "State" },
  words,
};

export default states(DeskTable, {
  default: scans,
  empty: { ...scans, rows: [] },
  zh: {
    ...scans,
    label: "扫描",
    columns: scans.columns.map((c, i) => ({
      ...c,
      label: ["开始时间", "状态", "来源组", "新回声", "摘要", "说明"][i] ?? "",
    })),
    search: { label: "搜索", placeholder: "来源或字词" },
    choice: { column: "state", label: "状态" },
  },
});
