/** @jsxImportSource preact */
import { states } from "../../runtime/index.ts";
import { photo } from "../NewsImage/NewsImage.states.tsx";
import type { NewsImageProps } from "../NewsImage/NewsImage.tsx";
import { ReportIssue, type ReportIssueProps, type ReportItem } from "./ReportIssue.tsx";

// Sample data from board 01 (the 14:00 edition of Nov 19), written out in
// English, and in Chinese for the state that follows the language.

const item = (
  slug: string,
  text: string,
  height: number,
  isNew: boolean,
  summary?: string,
  lang = "en",
): ReportItem => ({
  href: `/topic/${slug}`,
  title: { text, lang },
  height,
  isNew,
  meta: isNew
    ? "Formed this week. 4 independent sources, 12 echoes"
    : "4 independent sources, 12 echoes",
  ...(summary === undefined ? {} : { summary: { text: summary, lang } }),
});

const LEAD = {
  ...item(
    "chipmaker-ceo",
    "Chipmaker’s board rules out founder’s return as CEO",
    196,
    false,
    "The board said after a two-day meeting that the founder will not return as chief executive. A search for an outside candidate starts this month, and the interim chief stays until it ends.",
  ),
  label: "Lead",
  heightLabel: "Peak wave height",
};

const HIGHLIGHTS = [
  item(
    "ag-sues-agents",
    "State AG sues AI lab over 80 runaway-agent incidents",
    181,
    true,
    "The state's attorney general filed suit over 80 incidents in which the lab's agents acted outside what users had allowed.",
  ),
  item(
    "six-banks-offline",
    "Six US banks go offline in the same afternoon",
    171,
    true,
    "Online banking at six US banks stopped within the same hour. All six use the same core-systems vendor.",
  ),
  item(
    "oss-hacking-tool",
    "Security agencies warn about an open-source AI hacking tool",
    151,
    true,
    "The agencies say the tool chains known exploits without an operator.",
  ),
];

const SECTIONS = [
  {
    id: "section-models",
    name: "Models",
    count: "2 waves",
    items: [
      item(
        "flagship-benchmarks",
        "Benchmarks and disputes over the new flagship model keep brewing",
        144,
        false,
        "Independent benchmark runs put the new model ahead on coding and behind on long documents.",
      ),
      item(
        "open-weights-quarter-price",
        "Open-weights model released at 25% of flagship pricing",
        126,
        true,
      ),
    ],
  },
  {
    id: "section-agents",
    name: "Agents",
    count: "3 waves",
    items: [
      item(
        "agent-wallets",
        "Agent wallets: three ways to let an agent pay for you",
        124,
        false,
        "The assistant can now hold a balance and pay merchants up to a limit the user sets.",
      ),
      item(
        "airline-agents",
        "Airline bans AI agents from booking flights",
        99,
        false,
        "The airline changed its terms to forbid bookings made by automated agents.",
      ),
      item(
        "browser-agent-permissions",
        "Browser vendor adds a permissions prompt for agents",
        74,
        true,
      ),
    ],
  },
];

const BRIEFS = {
  id: "section-briefs",
  title: "In brief",
  note: "4 more waves, by peak",
  items: [
    item("inference-postmortem", "Postmortem of last week’s inference outage", 68, false),
    item("robotaxi-two-cities", "Robotaxi permit expands to two more cities", 63, true),
    item("extension-recall", "Retailer recalls a browser extension after a data leak", 57, false),
    item("agent-tool-registry", "A public registry for agent tool servers opens", 49, false),
  ],
};

const week = (monday: string, number: string, note: string, title: string, current = false) => ({
  href: `/reports/weekly/${monday}`,
  number,
  note,
  title: { text: title, lang: "en" },
  current,
});

const ARCHIVE: NonNullable<ReportIssueProps["archive"]> = {
  title: "Past issues",
  toggle: "Past issues · Nov 16 to Nov 22",
  groups: [
    {
      label: "November 2026",
      count: "3 issues",
      items: [
        week(
          "2026-11-16",
          "16",
          "to Nov 22",
          "Chip maker's board rules out the founder's return",
          true,
        ),
        week("2026-11-09", "9", "to Nov 15", "Six banks go down on the same afternoon"),
        week(
          "2026-11-02",
          "2",
          "to Nov 8",
          "Open-weight model ships at a quarter of the flagship's price",
        ),
      ],
    },
    {
      label: "October 2026",
      count: "1 issue",
      items: [week("2026-10-26", "26", "to Nov 1", "Airline bans AI agents from booking")],
    },
  ],
};

const PAGER: NonNullable<ReportIssueProps["pager"]> = {
  label: "The issues before and after",
  earlier: { href: "/reports/weekly/2026-11-09", label: "Previous: Nov 9 to Nov 15" },
};

const base: ReportIssueProps = {
  name: "Weekly report, Nov 16 to Nov 22",
  lead: LEAD,
  highlights: { title: "Highlights", items: HIGHLIGHTS },
  contents: { title: "In this report", label: "Sections of this report" },
  sections: SECTIONS,
  briefs: BRIEFS,
  archive: ARCHIVE,
  pager: PAGER,
};

/** A news image in its frame: a drawn "photo", or with none the wave's own picture. */
const picture = (seed: string, swell: number, withPhoto = true): NewsImageProps =>
  withPhoto
    ? {
        image: { src: photo(1200, 675), width: 1200, height: 675 },
        art: { seed, swell },
        credit: { text: "Image: example.com", href: `https://example.com/news/${seed}` },
      }
    : { art: { seed, swell }, credit: { text: "Picture: Breaker Delta" } };

/** The lead with no summary yet. */
function bare({ summary: _summary, ...rest }: ReportIssueProps["lead"]): ReportIssueProps["lead"] {
  return rest;
}

const GUIDE: NonNullable<ReportIssueProps["guide"]> = {
  label: "Guide",
  headline: "A founder stays out, and agents meet their first limits",
  lang: "en",
  refsLabel: "About",
  paragraphs: [
    {
      text: "The chipmaker's board settled the question that had hung over it: the founder will not return as chief executive, and a search for an outside candidate starts this month.",
      refs: [
        {
          href: "/topic/chipmaker-board-founder-ceo",
          label: "Chipmaker board rules out its founder",
          lang: "en",
        },
      ],
    },
    {
      text: "Much of the rest was about what agents may do without asking: a state lawsuit over 80 incidents, an airline's ban on agent bookings, and a browser's new permission prompt.",
      refs: [
        {
          href: "/topic/ai-lab-sued-over-agents",
          label: "AI lab sued over agents",
          lang: "en",
        },
        {
          href: "/topic/airline-bans-booking-agents",
          label: "Airline bans booking agents",
          lang: "en",
        },
        {
          href: "/topic/browser-agent-permissions",
          label: "Browser asks before agents act",
          lang: "en",
        },
      ],
    },
    // A paragraph whose waves have all left the site: no links under it.
    { text: "Two more stories were about systems failing in public.", refs: [] },
  ],
  note: "Written by a model from the summaries below, Nov 19, 14:00. Code checked that it cites only these waves and names nothing they do not.",
};

/** New launches of the period (新品): no number; one with a line, one that became a wave. */
const LAUNCHES: NonNullable<ReportIssueProps["launches"]> = {
  id: "report-launches",
  name: "New launches",
  count: "3 launches",
  items: [
    {
      href: "https://example.com/launch/notes-app",
      title: { text: "Margin: a notes app that files itself", lang: "en" },
      note: { text: "A notes app for the phone; free to try from the app store.", lang: "en" },
      meta: "Product Hunt. Seen Nov 19, 12:40",
    },
    {
      href: "https://example.com/launch/tiny-agent",
      title: { text: "Show HN: a 300-line coding agent", lang: "en" },
      meta: "Hacker News. Seen Nov 19, 13:10",
      wave: { href: "/topic/tiny-coding-agent", label: "Became a wave" },
    },
    {
      href: "https://example.com/launch/voice-model",
      title: { text: "An open voice model for small devices", lang: "en" },
      meta: "Hugging Face. Seen Nov 19, 09:30",
    },
  ],
};

export default states(ReportIssue, {
  default: base,
  // With the period's new launches, a section before the waves' sections.
  launches: { ...base, launches: LAUNCHES },
  // With the guide article a model wrote for the period.
  guide: {
    ...base,
    guide: GUIDE,
  },
  // With news images (owner, 2026-12-21): the lead's, the highlights' and one beside each
  // guide paragraph, at the end of one and the start of the next; the last has none.
  images: {
    ...base,
    guide: {
      ...GUIDE,
      paragraphs: GUIDE.paragraphs.map((p, i) =>
        i === 0
          ? { ...p, image: picture("chipmaker-board-founder-ceo", 0.8) }
          : i === 1
            ? { ...p, image: picture("ai-lab-sued-over-agents", 0.6, false) }
            : p,
      ),
    },
    lead: { ...LEAD, image: { ...picture("chipmaker-ceo", 0.9), eager: true } },
    highlights: {
      title: "Highlights",
      items: HIGHLIGHTS.map((h, i) => ({ ...h, image: picture(h.href, 0.5, i !== 1) })),
    },
  },
  // A quiet period: the lead alone.
  one: {
    name: "Daily report, Thu, Nov 19",
    lead: bare(LEAD),
    sections: [],
  },
  // One section, no briefs: no index of sections.
  few: {
    name: "Daily report, Thu, Nov 19",
    lead: LEAD,
    highlights: { title: "Highlights", items: HIGHLIGHTS.slice(0, 2) },
    contents: { title: "In this report", label: "Sections of this report" },
    sections: SECTIONS.slice(0, 1),
  },
  zh: {
    name: "周报，11月16日至11月22日",
    lead: {
      ...item(
        "chipmaker-ceo",
        "芯片厂董事会排除创始人回归 CEO 的可能",
        196,
        false,
        "董事会在两天的会议后表示，创始人不会回任首席执行官。本月开始从外部物色人选，临时首席执行官留任到人选确定。",
        "zh",
      ),
      meta: "6 个独立来源，31 条回波",
      label: "头条",
      heightLabel: "浪高峰值",
    },
    highlights: {
      title: "看点",
      items: [
        {
          ...item(
            "ag-sues-agents",
            "州检察长就 80 起失控智能体事件起诉一家 AI 实验室",
            181,
            true,
            "州检察长就 80 起智能体越权行事的事件提起诉讼。",
            "zh",
          ),
          meta: "本周新成。4 个独立来源，14 条回波",
        },
      ],
    },
    contents: { title: "本期版面", label: "本期各版" },
    sections: [
      {
        id: "section-models",
        name: "模型",
        count: "1 个浪",
        items: [
          {
            ...item(
              "flagship-benchmarks",
              "新旗舰模型的跑分与争议持续发酵",
              144,
              false,
              undefined,
              "zh",
            ),
            meta: "5 个独立来源，22 条回波",
          },
        ],
      },
    ],
    briefs: {
      id: "section-briefs",
      title: "快讯",
      note: "另外 1 个浪，按峰值排",
      items: [
        item("robotaxi-two-cities", "无人出租车许可扩大到两座城市", 63, true, undefined, "zh"),
      ],
    },
    archive: {
      title: "往期",
      toggle: "往期 · 11月16日至11月22日",
      groups: [
        {
          label: "2026年11月",
          count: "2 期",
          items: [
            {
              href: "/zh-hans/reports/weekly/2026-11-16",
              number: "16",
              note: "至 11月22日",
              title: { text: "芯片厂董事会排除创始人回归", lang: "zh" },
              current: true,
            },
            {
              href: "/zh-hans/reports/weekly/2026-11-09",
              number: "9",
              note: "至 11月15日",
              title: { text: "六家银行同一个下午宕机", lang: "zh" },
              current: false,
            },
          ],
        },
      ],
    },
    pager: {
      label: "前后各期",
      earlier: { href: "/zh-hans/reports/weekly/2026-11-09", label: "上一期：11月9日至11月15日" },
    },
  },
});
