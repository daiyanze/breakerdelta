/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { StorySheet, type StorySheetProps } from "./StorySheet.tsx";

// Invented text. The story and what stands under the facts are the page's
// own components; plain paragraphs stand in for them here.
const plain: Omit<StorySheetProps, "children"> = {
  id: "story-sheet-title",
  title: { text: "A sample harbour reopens two days after the storm", lang: "en" },
  byline: "6 independent sources, 31 echoes",
  factsName: "The wave in figures",
  facts: [
    { label: "High water", value: "196, Nov 19 at 14:00" },
    { label: "Became a wave", value: "Nov 12 at 18:00" },
    { label: "From first report to wave", value: "1 h" },
    { label: "Ahead of the mainstream press", value: "3 h" },
  ],
};

const day = (name: string, n: number, tag?: string) => ({
  day: name,
  rows: Array.from({ length: n }, (_, i) => ({
    time: `${String(9 + i).padStart(2, "0")}:10`,
    source: ["Harbour Gazette", "The Quay Post", "Example Wire and its many regional editions"][
      i % 3
    ] as string,
    ...(i === 0 && tag !== undefined ? { tag } : {}),
    title: {
      text: [
        "Sample harbour opens two of its three berths",
        "Pilots back at work after the storm, port says",
        "A very long headline from a wire service that runs on and on to show how a row wraps under its source",
      ][i % 3] as string,
      lang: "en",
    },
    ...(i % 4 === 3 ? {} : { href: `https://example.com/a/${name.length}-${i}` }),
  })),
});

// The whole page of the owner's prototype (2026-12-28).
const full: Partial<StorySheetProps> = {
  back: { text: "Back to the front page", href: "#front" },
  deck: { text: "The harbour board says ships may come in again.", lang: "en" },
  chart: {
    name: "Wave height",
    heights: [0, 40, 180, 196, 150, 120, 90, 96, 70, 40, 22, 10],
    echoes: [0, 0.02, 0.05, 0.1, 0.11, 0.3, 0.34, 0.6, 0.95],
    from: "Nov 12",
    to: "Nov 19",
    times: Array.from(
      { length: 12 },
      (_, i) => `Nov ${12 + Math.floor(i / 2)} at ${i % 2 === 0 ? "09" : "21"}:00`,
    ),
    told: "Height {height}, {time}",
  },
  first: {
    name: "Who reported first",
    rows: [
      { source: "Harbour Gazette", when: "Nov 12 at 16:40" },
      { source: "The Quay Post", when: "25 min later" },
      { source: "Example Wire and its many regional editions", when: "3 h later" },
    ],
  },
  sources: {
    name: "Where the echoes came from",
    rows: [
      { source: "Harbour Gazette", count: "9", share: 1 },
      { source: "Example Wire and its many regional editions", count: "4", share: 0.44 },
      { source: "Others", count: "1", share: 0.11 },
    ],
  },
  same: {
    name: "Also in this section",
    items: [
      {
        href: "#a",
        title: { text: "Ferry line adds a night crossing", lang: "en" },
        note: "12 echoes",
      },
      {
        href: "#b",
        title: { text: "Crane insurer sends inspectors", lang: "en" },
        note: "4 echoes",
      },
    ],
  },
  reports: {
    name: "From the sources",
    days: [day("Thursday, Nov 12", 5, "First"), day("Friday, Nov 13", 3)],
    rest: { all: "See all 31 reports", days: [day("Saturday, Nov 14", 4)] },
  },
  pager: {
    previous: {
      label: "Previous story",
      href: "#p",
      title: { text: "Union counts the hours lost at the quay", lang: "en" },
    },
    next: {
      label: "Next story",
      href: "#n",
      title: { text: "Sea wall report due next week", lang: "en" },
    },
  },
};

const base = { ...plain, kicker: { text: "Page 7, Infrastructure & chips", href: "#section" } };

const text = (
  <p>
    The harbour board said on Tuesday that ships may come in again, two days after the storm closed
    the gates. Pilots will bring the first six vessels in before noon.
  </p>
);

export default states(StorySheet, {
  default: { ...base, ...full, children: text },
  // The first story of an edition: nothing before it.
  bare: { ...base, rail: <p>Read next</p>, children: text },
  plain: { ...plain, facts: plain.facts.slice(0, 2), children: text },
  imported: {
    ...plain,
    kicker: { text: "Before 1.0", href: "#archive" },
    byline: "",
    note: "Imported from Breaker Delta before 1.0. It was in 2 editions between Nov 12 and Nov 13. Today's rules did not count it as a wave, so it has no height, rank or chart.",
    factsName: "In these editions",
    facts: [
      { label: "Nov 12", value: "First seen", href: "#day-12" },
      { label: "Nov 13", value: "Again", href: "#day-13" },
    ],
    children: text,
  },
  zh: {
    ...base,
    kicker: { text: "算力与芯片", href: "#section" },
    title: { text: "风暴过后两天，示例港口重新开放", lang: "zh" },
    byline: "6 个独立来源，31 条回波",
    factsName: "这道浪的数字",
    facts: [
      { label: "最高", value: "196，11月19日 14:00" },
      { label: "成浪", value: "11月12日 18:00" },
    ],
    children: <p lang="zh">港务局周二表示，风暴关闭闸门两天之后，船只可以重新进港。</p>,
  },
});
