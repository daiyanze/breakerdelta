/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { ReportIssue, type ReportIssueProps, type ReportWaveRow } from "./ReportIssue.tsx";

// Sample data from board 01 (the 14:00 edition of Nov 19), written out in
// English, and in Chinese for the state that follows the language.

/** A last day of heights: up to `to` from `from`, over the last `hours`. */
const run = (from: number, to: number, hours = 24): number[] =>
  Array.from({ length: hours }, (_, i) =>
    Math.round(from + ((to - from) * i) / Math.max(1, hours - 1)),
  );

const wave = (
  slug: string,
  text: string,
  height: number,
  trend?: readonly number[],
  lang = "en",
): ReportWaveRow => ({
  href: `/topic/${slug}`,
  title: { text, lang },
  height,
  ...(trend === undefined ? {} : { trend }),
});

const CEO = wave("chipmaker-ceo", "Founder CEO is out", 196, run(170, 196));
const SUED = wave("ag-sues-agents", "AI lab sued over agents", 181, run(60, 181, 15));
const AIRLINE = wave("airline-agents", "Airline bans agent bookings", 99, run(99, 72));
const WALLETS = wave("agent-wallets", "Agent wallets", 124, run(124, 96));
const BANKS = wave("six-banks-offline", "Six banks offline", 171, run(80, 171, 11));
const TOOL = wave("oss-hacking-tool", "AI hacking tool warning", 151, run(70, 151, 18));

const OTHERS: readonly ReportWaveRow[] = [
  wave("flagship-benchmarks", "Benchmarks and disputes over the new flagship keep brewing", 144),
  wave("fake-discounts", "Black Friday audit: 29% of 351 deals were not deals", 131),
  wave("open-weights", "Open-weights model released at 25% of flagship pricing", 126),
  wave("inference-postmortem", "Postmortem of last week’s inference outage", 68),
  wave("robotaxi-two-cities", "Robotaxi permit expands to two more cities", 63),
];

const day = (n: number, title?: string, current = false) => ({
  href: `/reports/daily/2026-11-${n}`,
  period: `Nov ${n}`,
  ...(title === undefined ? {} : { title: { text: title, lang: "en" } }),
  current,
});

const drawing = (width: number, height: number) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="gray"/><circle cx="50%" cy="50%" r="80" fill="silver"/></svg>`,
  )}`;

const base: ReportIssueProps = {
  id: "report",
  kinds: {
    label: "Report",
    items: [
      { href: "/reports/daily/2026-11-19", label: "Daily", current: true },
      { href: "/reports/weekly", label: "Weekly", current: false },
      { href: "/reports/monthly", label: "Monthly", current: false },
    ],
  },
  archive: {
    title: "Past issues",
    toggle: "Past issues",
    items: [
      day(19, "Founder CEO is out", true),
      day(18, "An airline bans agents from booking"),
      day(17, "Cloud inference goes down"),
      // Its lead wave is gone: the day alone.
      day(16),
    ],
  },
  period: "Thu, Nov 19",
  title: { text: "A founder stays out, and agents meet their first limits", lang: "en" },
  parts: [
    {
      text: {
        text: "The chip maker’s board has settled a long question: the founder will not return as chief executive, and the search for an outside candidate starts this month.",
        lang: "en",
      },
      waves: [CEO],
    },
    {
      text: {
        text: "Much of the rest asks one thing: what may an agent do without asking. A state attorney general sued an AI lab over 80 incidents of agents acting beyond their orders, and an airline changed its terms to refuse bookings made by agents. The other way round, an assistant can now hold a balance and pay merchants within a limit.",
        lang: "en",
      },
      waves: [SUED, AIRLINE, WALLETS],
    },
    {
      text: {
        text: "Two more are about failures. Online banking at six banks stopped within the same hour, and a security agency warns of an open-source tool that chains known flaws by itself.",
        lang: "en",
      },
      waves: [BANKS, TOOL],
    },
  ],
  wavesLabel: "The waves this paragraph is about",
  points: 24,
  note: "Written by AI; code checked what it cites.",
  others: {
    title: "The day’s other waves",
    waves: OTHERS,
    all: "Show all 5",
    fewer: "Show fewer",
  },
  pager: {
    label: "The issues before and after",
    earlier: { href: "/reports/daily/2026-11-18", label: "Previous: Wed, Nov 18" },
  },
};

const { archive: _archive, others: _others, pager: _pager, note: _note, ...bare } = base;

const sheetRow = (n: number, title: string, tag?: string) => ({
  href: `#sheet-${n}`,
  title: { text: title, lang: "en" },
  summary: { text: "One sentence on what happened, in the page's language.", lang: "en" },
  meta: `Agents, height ${180 - n * 12}, ${6 - (n % 3)} sources`,
  ...(tag === undefined ? {} : { tag }),
});

export default states(ReportIssue, {
  default: base,
  // The newspaper's page: a head, one sentence, the ranked waves and a rail of counts.
  sheet: {
    ...base,
    id: "report-sheet",
    heading: {
      back: { href: "#back", label: "Back issues" },
      title: "Daily",
      note: "Nov 19, Thursday",
    },
    lede: "16 waves stood in this issue, the tallest at 196; 5 of them formed in it.",
    top: {
      title: "The 3 tallest waves",
      rows: [
        sheetRow(0, "Harbour board votes to move the ferry pier"),
        sheetRow(1, "Lighthouse keepers ask for a second lamp", "New"),
        sheetRow(2, "Fish market moves its opening hour"),
      ],
    },
    categories: {
      title: "Waves by category",
      rows: [
        { name: "Agents", count: 6 },
        { name: "Models", count: 4 },
        { name: "Research", count: 1 },
      ],
    },
    fresh: {
      title: "Newly formed",
      rows: [
        {
          href: "#fresh-1",
          title: { text: "Lighthouse keepers ask for a second lamp", lang: "en" },
          height: 168,
        },
      ],
    },
  },
  // With a news image beside the first paragraph, its waves under the words.
  image: {
    ...base,
    image: {
      src: drawing(1200, 800),
      width: 1200,
      height: 800,
      credit: { text: "Image: news.example", href: "https://news.example/a" },
    },
  },
  // New launches of the period: one with a line, one that became a wave.
  launches: {
    ...base,
    launches: {
      id: "report-launches",
      name: "New launches",
      items: [
        {
          href: "https://example.com/launch/notes-app",
          title: { text: "Margin: a notes app that files itself", lang: "en" },
          note: { text: "A notes app for the phone; free to try.", lang: "en" },
          meta: "Product Hunt. Seen Nov 19, 12:40",
        },
        {
          href: "https://example.com/launch/tiny-agent",
          title: { text: "Show HN: a 300-line coding agent", lang: "en" },
          meta: "Hacker News. Seen Nov 19, 13:10",
          wave: { href: "/topic/tiny-coding-agent", label: "Became a wave" },
        },
      ],
    },
  },
  // More other waves than are shown at once: a button opens the rest.
  many: {
    ...base,
    others: {
      title: "The month’s other waves",
      waves: Array.from({ length: 27 }, (_, i) =>
        wave(`other-${i}`, `Another wave of the month, number ${i + 1}`, 140 - i * 4),
      ),
      all: "Show all 27",
      fewer: "Show fewer",
    },
  },
  // A quiet period: one wave with no summary, no other issue.
  one: {
    ...bare,
    title: { text: "Chipmaker’s board rules out founder’s return as CEO", lang: "en" },
    parts: [{ waves: [wave("chipmaker-ceo", "Founder CEO is out", 196)] }],
  },
  zh: {
    ...base,
    kinds: {
      label: "报告种类",
      items: [
        { href: "/zh-hans/reports/daily/2026-11-19", label: "日报", current: true },
        { href: "/zh-hans/reports/weekly", label: "周报", current: false },
        { href: "/zh-hans/reports/monthly", label: "月报", current: false },
      ],
    },
    archive: {
      title: "往期",
      toggle: "往期",
      items: [
        {
          href: "/zh-hans/reports/daily/2026-11-19",
          period: "11月19日周四",
          title: { text: "创始人 CEO 出局", lang: "zh" },
          current: true,
        },
        {
          href: "/zh-hans/reports/daily/2026-11-18",
          period: "11月18日周三",
          title: { text: "航空公司禁止智能体订票", lang: "zh" },
          current: false,
        },
      ],
    },
    period: "11月19日周四",
    title: { text: "创始人不回归，智能体第一次碰到边界", lang: "zh" },
    parts: [
      {
        text: {
          text: "芯片厂商的董事会给悬了很久的问题下了结论：创始人不会回来当首席执行官，本月开始从外部找人。",
          lang: "zh",
        },
        waves: [wave("chipmaker-ceo", "创始人 CEO 出局", 196, run(170, 196), "zh")],
      },
      {
        text: {
          text: "其余的内容大多在问同一件事：智能体不经询问可以做什么。一位州总检察长起诉了一家 AI 实验室，一家航空公司改了条款，禁止智能体订票。",
          lang: "zh",
        },
        waves: [
          wave("ag-sues-agents", "AI 实验室因智能体被诉", 181, run(60, 181, 15), "zh"),
          wave("airline-agents", "禁止智能体订票", 99, run(99, 72), "zh"),
        ],
      },
    ],
    wavesLabel: "这一段讲的浪",
    note: "AI 撰写，引用已由代码核对",
    others: {
      title: "这一天的其他浪",
      waves: [wave("flagship-benchmarks", "新旗舰模型的跑分与争议持续发酵", 144, undefined, "zh")],
      all: "看全部 1 个",
      fewer: "收起",
    },
    pager: {
      label: "前后各期",
      earlier: { href: "/zh-hans/reports/daily/2026-11-18", label: "上一期：11月18日周三" },
    },
  },
});
