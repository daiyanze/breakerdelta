/** @jsxImportSource preact */
import { states } from "../../runtime/index.ts";
import { FirstSeen, type FirstSeenProps, type FirstSeenRow } from "./FirstSeen.tsx";

const DAY = "2026-11-12T";
type Given = [clock: string, source: string, title: string, count?: string];
const rows = (lang: string, given: readonly Given[]): FirstSeenRow[] =>
  given.map(([clock, source, title, count], i) => ({
    id: `echo-${i}-${clock}`,
    at: `${DAY}${clock}:00+09:00`,
    time: i === 0 ? `Nov 12, ${clock}` : clock,
    source,
    title: { text: title, lang },
    href: `https://example.com/${i}-${clock.replace(":", "")}`,
    ...(count === undefined ? {} : { count }),
  }));

const EN: FirstSeenProps = {
  id: "first-seen",
  title: "Who had it first",
  rows: rows("en", [
    ["15:20", "Hacker News", "Board statement on the CEO question", "9 reports"],
    ["16:05", "Lobsters", "The founder is not coming back", "4 reports"],
    ["17:40", "The Example Times", "Chipmaker board rules out founder's return", "12 reports"],
    ["19:10", "DEV.to", "What the board's letter says, line by line", "1 report"],
  ]),
  wave: {
    before: 3,
    at: `${DAY}18:00:00+09:00`,
    lead: "18:00: it became a wave.",
    text: "Seen 5 hours before the mainstream press.",
  },
  rest: {
    rows: rows("en", [
      ["16:30", "Hacker News", "Discussion: who runs the company now"],
      ["20:15", "The Example Times", "Shares fall after the letter"],
    ]),
    all: "See all 26 reports",
    fewer: "Show fewer",
  },
};

export default states(FirstSeen, {
  default: EN,
  open: { ...EN, open: true },
  "wave-last": {
    id: EN.id,
    title: EN.title,
    rows: EN.rows.slice(0, 3),
    wave: { before: 3, at: `${DAY}18:00:00+09:00`, lead: "18:00: it became a wave." },
  },
  "no-link": {
    id: EN.id,
    title: EN.title,
    rows: EN.rows.slice(0, 2).map(({ href: _href, ...row }) => row),
  },
  long: {
    ...EN,
    rows: rows("de", [
      [
        "15:20",
        "Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft",
        "Donaudampfschifffahrtselektrizitätenhauptbetriebswerkbauunterbeamtengesellschaft und elf weitere Firmen dementieren",
        "1,204 reports",
      ],
    ]),
    wave: { before: 1, at: `${DAY}18:00:00+09:00`, lead: "18:00: it became a wave." },
  },
  zh: {
    id: EN.id,
    title: "谁先说的",
    rows: rows("zh", [
      ["15:20", "Hacker News", "董事会谈 CEO 人选", "9 条"],
      ["16:05", "Lobsters", "创始人不会回来", "4 条"],
    ]).map((r, i) => (i === 0 ? { ...r, time: "11月12日 15:20" } : r)),
    wave: {
      before: 2,
      at: `${DAY}18:00:00+09:00`,
      lead: "18:00，成浪。",
      text: "比主流媒体早 5 小时看到。",
    },
    rest: { rows: EN.rest?.rows ?? [], all: "看全部 15 条报道", fewer: "收起" },
  },
});
