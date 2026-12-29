/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import DataDesk, { type DataDeskProps } from "./DataDesk.island.tsx";
import type { DeskRow } from "./desk.ts";

// Invented waves over three weeks of a sample December.
const TITLES = [
  "A sample harbour reopens",
  "Ferry line adds a night crossing",
  "Crane insurer sends inspectors",
  "Union counts the hours lost at the quay",
  "Sea wall report due next week",
  "Pilot boats get a new radio",
  "Fish market moves its opening hour",
];
const CATEGORIES = ["models", "agents", "research", null] as const;

const rows: DeskRow[] = Array.from({ length: 18 }, (_, i) => ({
  slug: `sample-${i}`,
  title: `${TITLES[i % TITLES.length]} (${i + 1})`,
  lang: "en",
  href: `#sample-${i}`,
  category: CATEGORIES[i % CATEGORIES.length] ?? null,
  peak: 96 - i * 5,
  day: `2026-12-${String(4 + ((i * 5) % 19)).padStart(2, "0")}`,
  sources: 2 + (i % 5),
  echoes: 3 + ((i * 7) % 16),
  formed: true,
}));

const base: DataDeskProps = {
  id: "desk",
  rows,
  categories: [
    { key: "models", label: "Models" },
    { key: "agents", label: "Agents" },
    { key: "research", label: "Research" },
  ],
  uncategorized: "Other",
  fields: {
    name: "Narrow the waves",
    day: "Day",
    category: "Category",
    query: "Title",
    placeholder: "Words in the title",
  },
  heading: { page: "Page 10", title: "Data", note: "Nov 3 to Nov 23, 18 waves" },
  count: "{count} waves and {echoes} echoes match",
  fronts: {
    name: "Who held the page each day",
    note: "A day's tallest wave, and its part of the heights of every wave that peaked that day.",
  },
  surges: {
    name: "The days a section surged",
    note: "A section's waves on a day against its average on the other days.",
    times: "{times}×",
    none: "No day stands out in this span.",
  },
  table: {
    name: "Every wave",
    title: "Wave",
    category: "Category",
    peak: "Peak",
    day: "Peak day",
    sources: "Sources",
    echoes: "Echoes",
  },
  charts: {
    byDay: "Waves by peak day",
    byCategory: "Waves by category",
    day: "Day",
    category: "Category",
  },
  cross: {
    name: "Category by time",
    across: "Columns",
    measure: "Count",
    week: "Weeks",
    day: "Days",
    total: "Total",
  },
  measures: { waves: "Waves", echoes: "Echoes", sources: "Sources", peak: "Tallest peak" },
  words: {
    locale: "en",
    rows: "{from}–{to} of {of}",
    page: "Page {page} of {of}",
    empty: "No waves in this period.",
    none: "No wave matches.",
    first: "First page",
    previous: "Previous page",
    next: "Next page",
    last: "Last page",
    size: "Rows per page",
    all: "All",
    from: "From",
    to: "To",
    anyDate: "Any day",
    search: "Search",
    noMatch: "Nothing matches",
    clear: "Clear",
    clearAll: "Clear all",
    remove: "Remove {what}",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    previousYear: "Previous year",
    nextYear: "Next year",
    numbers: "Show the numbers",
    nothing: "Nothing to show",
    total: "Total",
  },
};

const GROUPS = ["Wire desks", "Forums", "Lab blogs", "Code hosts"];
/** Three to six echoes a wave over its first days, a group joining every few hours. */
const echoes: NonNullable<DataDeskProps["echoes"]> = {
  slugs: rows.map((r) => r.slug),
  groups: GROUPS.map((name, i) => ({ id: `g${i}`, name })),
  days: Array.from({ length: 22 }, (_, i) => `2026-12-${String(4 + i).padStart(2, "0")}`),
  companies: ["Northfab", "Lumen Labs", "Harbor AI"].map((name, i) => ({ id: `c${i}`, name })),
  rows: rows.flatMap((r, i) =>
    Array.from({ length: 3 + (i % 4) }, (_, n): [number, number, number, number, number[]] => {
      const day = Number(r.day.slice(8)) - 4;
      const hours = n * (5 + (i % 3) * 4);
      return [
        i,
        (i + n) % GROUPS.length,
        day * 1440 + hours * 60,
        Math.min(21, day + (hours >= 24 ? 1 : 0)),
        (i + n) % 3 === 0 ? [i % 3] : n === 0 ? [(i + 1) % 3, (i + 2) % 3] : [],
      ];
    }),
  ),
};

export default states<DataDeskProps>(DataDesk, {
  default: base,
  echoes: {
    ...base,
    id: "desk-echoes",
    echoes,
    reach: {
      field: "Source group",
      most: {
        name: "Groups with the most echoes",
        note: "By source group.",
        figure: "{count} echoes",
      },
      early: {
        name: "Who reports early",
        note: "Median hours behind a story's first echo.",
        figure: "{hours} h",
        none: "No group has reported 4 stories yet.",
      },
      warm: {
        name: "How long a story stays warm",
        note: "Share of the first 72 hours in each 6.",
        step: "{from}–{to} h",
        share: "Share of echoes (%)",
      },
      spread: {
        name: "How a story spread",
        note: "Groups joined by each 6 hours.",
        figure: "{count} groups",
        none: "No story has been reported by two groups yet.",
      },
      spark: "Echoes by day",
    },
    named: {
      field: "Company",
      most: { name: "Companies named most", note: "By echo title.", figure: "{count} echoes" },
      shift: {
        name: "Who is named more",
        note: "Hollow is the 7 days before, full is the last 7 days.",
        figure: "{was} to {now}",
        none: "No echo title of these two weeks names a company.",
      },
    },
  },
  empty: { ...base, id: "desk-empty", rows: [] },
});
