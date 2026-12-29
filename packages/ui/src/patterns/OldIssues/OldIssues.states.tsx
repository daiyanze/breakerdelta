/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { type OldDay, OldIssues, type OldIssuesProps } from "./OldIssues.tsx";

// Invented sample text after the owner's prototype (2026-12-29). The number
// of days and the length of a title set the layout, so a long one, a day
// with two editions and a Chinese page are states (ADR 0020, section 12).

const en = (text: string) => ({ text, lang: "en" });
const zh = (text: string) => ({ text, lang: "zh" });

const day = (n: number, weekday: string, titles: readonly string[], count: number): OldDay => ({
  href: `/archive/2026-11-${n}`,
  day: String(n),
  weekday,
  label: `${weekday}, Nov ${n}`,
  ...(titles[0] === undefined ? {} : { title: en(titles[0]) }),
  more: titles.slice(1).map(en),
  count: count === 1 ? "1 topic" : `${count} topics`,
});

const MONTHS: NonNullable<OldIssuesProps["months"]> = [
  {
    name: "Nov",
    days: [
      day(
        28,
        "Saturday",
        [
          "Regulator weighs a wider role for software in its control rooms",
          "Lab ships two models",
          "Opposition to data centres grows",
        ],
        5,
      ),
      day(
        27,
        "Friday",
        ["Earnings calm the market's worry about debt", "A safety flaw draws notice"],
        4,
      ),
      day(26, "Thursday", ["Cloud firm adds controlled access for agents"], 1),
    ],
  },
  {
    name: "Oct",
    days: [day(31, "Saturday", ["A study of bias in agents"], 4), day(30, "Friday", [], 2)],
  },
];

const ENTRIES = [
  {
    href: "/topic/a",
    title: en("Regulator weighs a wider role for software in its control rooms"),
    summary: en("Officials have argued in private for handing part of the work to software."),
    tag: { text: "First seen", first: true },
  },
  {
    href: "/topic/b",
    title: en("Lab ships two models"),
    summary: en("Both are available from today."),
    tag: { text: "First seen", first: true },
  },
  {
    href: "/topic/c",
    title: en("Opposition to data centres grows"),
    tag: { text: "Seen again", first: false },
  },
];

const HEAD = {
  back: { href: "/archive", label: "Before 1.0" },
  title: "November 28",
  note: "Saturday, 3 topics",
};

export default states(OldIssues, {
  days: { back: { href: "/reports", label: "Back to back issues" }, months: MONTHS },
  day: {
    head: HEAD,
    lede: "The old edition of this day, from Breaker Delta before 1.0, imported as it was.",
    editions: [{ name: "07:00", entries: ENTRIES }],
    pager: {
      label: "Other days",
      earlier: { href: "/archive/2026-11-27", kicker: "The day before", label: "November 27" },
      later: { href: "/archive/2026-11-29", kicker: "The day after", label: "November 29" },
    },
  },
  "two-editions": {
    head: HEAD,
    editions: [
      { name: "07:00", entries: ENTRIES.slice(0, 2) },
      { name: "19:00", entries: ENTRIES.slice(2) },
    ],
    pager: {
      label: "Other days",
      earlier: { href: "/archive/2026-11-27", kicker: "The day before", label: "November 27" },
    },
  },
  long: {
    back: { href: "/reports", label: "Back to back issues" },
    months: [
      {
        name: "Nov",
        days: [
          day(
            28,
            "Saturday",
            [
              "A title long enough to wrap onto a second line of the column, with https://example.com/a-very-long-path-without-a-single-space-in-it in it",
              "A second title that is also rather long, so the quiet line under the first wraps as well",
              "A third",
            ],
            12,
          ),
        ],
      },
    ],
  },
  zh: {
    back: { href: "/reports", label: "回到往期" },
    months: [
      {
        name: "11 月",
        days: [
          {
            href: "/archive/2026-11-28",
            day: "28",
            weekday: "星期六",
            label: "11月28日 星期六",
            title: zh("监管机构考虑让软件承担更多调度工作"),
            more: [zh("一家实验室发布两个模型"), zh("反对数据中心的声音变大")],
            count: "5 个话题",
          },
        ],
      },
    ],
  },
});
