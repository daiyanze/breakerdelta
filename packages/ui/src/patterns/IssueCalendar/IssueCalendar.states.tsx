/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import type { IssueCalendarProps, IssueLink, IssueMonth } from "./IssueCalendar.tsx";
import { IssueCalendar } from "./IssueCalendar.tsx";

// Invented issues. November 2026 starts on a Sunday and December on a
// Tuesday, so both edges of a month's rows show.
const TITLES = [
  "A sample harbour reopens",
  "Ferry line adds a night crossing",
  "Crane insurer sends inspectors",
  "Union counts the hours lost at the quay",
  "Sea wall report due next week",
];
const issue = (n: number, label: string, more: Partial<IssueLink> = {}): IssueLink => ({
  href: `#issue-${n}`,
  label,
  title: { text: TITLES[n % TITLES.length] ?? "", lang: "en" },
  ...more,
});

/** A month whose first day is `first` (0 = Monday), with reports from `from` to `to`. */
function month(
  id: string,
  name: string,
  first: number,
  length: number,
  from: number,
  to: number,
): IssueMonth {
  const weeks: IssueMonth["weeks"][number][] = [];
  for (let start = 1 - first; start <= length; start += 7) {
    const days = Array.from({ length: 7 }, (_, i) => {
      const day = start + i;
      if (day < 1 || day > length) return null;
      if (day < from || day > to) return { day };
      return {
        day,
        report: issue(day, `Daily report, ${name} ${day}`, {
          current: day === to,
          ...(day === to ? { note: "53 waves, tallest 75" } : {}),
        }),
      };
    });
    const has = days.some((d) => d !== null && d.report !== undefined);
    weeks.push({
      days,
      ...(has ? { weekly: issue(start + 40, "Weekly report", { note: "Week 50" }) } : {}),
    });
  }
  return { id, name, weeks };
}

const base: Pick<IssueCalendarProps, "weekdays" | "weeklyName"> = {
  weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  weeklyName: "Weekly",
};
const december = month("2026-12", "December 2026", 1, 31, 1, 19);
const november: IssueMonth = {
  ...month("2026-11", "November 2026", 6, 30, 12, 30),
  monthly: {
    ...issue(3, "Monthly report, November 2026"),
    name: "Monthly",
    note: "189 waves, tallest 937",
    go: "Read the monthly report",
  },
};

export default states(IssueCalendar, {
  default: {
    ...base,
    heading: "Back issues",
    weekName: "This week",
    hint: "A day opens that day's report; the last cell of a row is that week's report.",
    months: [december, november],
  },
  first: { ...base, months: [month("2026-12", "December 2026", 1, 31, 19, 19)] },
  zh: {
    weekdays: ["一", "二", "三", "四", "五", "六", "日"],
    weeklyName: "周报",
    months: [
      {
        ...month("2026-11", "2026年11月", 6, 30, 12, 30),
        monthly: {
          href: "#m",
          label: "月报，2026年11月",
          name: "月报",
          title: { text: "示例港口重新开放", lang: "zh" },
        },
      },
    ],
  },
});
