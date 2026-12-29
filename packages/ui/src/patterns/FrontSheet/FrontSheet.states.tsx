/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { photo } from "../NewsImage/NewsImage.states.tsx";
import type { FrontSheetCell, FrontSheetProps, FrontSheetStory } from "./FrontSheet.tsx";
import { FrontSheet } from "./FrontSheet.tsx";

// Invented stories on a reserved host. A page's layout follows its text's
// length, so long text, Chinese and a nearly empty page are states (ADR
// 0020, section 12).
const SITE = "https://example.com";
const TREND = [0, 8, 30, 71, 96, 110, 118, 121, 124, 126, 130, 133, 137, 140, 144, 150, 153, 158];

const EN = [
  "The harbour board said on Tuesday that ships may come in again, two days after the storm closed the gates.",
  "Pilots will bring the first six vessels in before noon, and the ferry line resumes its night crossing on Thursday.",
  "The board has not said who pays for the broken crane. Its insurer sent two inspectors, and the union asked for a count of the hours lost.",
  "A second report, due next week, will say whether the sea wall holds another winter.",
];
const ZH = [
  "港务局周二表示，风暴关闭闸门两天之后，船只可以重新进港。",
  "引航员将在中午前带进头六艘船，渡轮公司周四恢复夜间航线。",
  "港务局没有说明损坏的吊机由谁出钱。保险公司派了两名检查员，工会要求统计损失的工时。",
  "第二份报告下周发布，会说明防波堤能否再撑一个冬天。",
];

const story = (
  i: number,
  lang: "en" | "zh",
  o: { picture?: boolean; paragraphs?: number; wire?: boolean } = {},
): FrontSheetStory => {
  const words = lang === "en" ? EN : ZH;
  const title =
    lang === "en"
      ? [
          "A sample harbour reopens after the storm",
          "Ferry line adds a night crossing",
          "Crane insurer sends inspectors",
          "Union counts the hours lost at the quay",
          "Sea wall report due next week",
          "Pilots bring six vessels in before noon",
        ]
      : [
          "示例港口在风暴后重新开放",
          "渡轮公司增开夜间航线",
          "吊机保险公司派出检查员",
          "工会统计码头损失的工时",
          "防波堤报告下周发布",
          "引航员中午前带进六艘船",
        ];
  return {
    href: `${SITE}/topic/${lang}-${i}`,
    title: { text: title[i % title.length] as string, lang },
    deck: { text: words[0] as string, lang },
    text: { paragraphs: words.slice(1, 1 + (o.paragraphs ?? 2)), lang },
    trend: TREND.slice(0, 18 - (i % 5) * 3).map((h) => Math.round(h / (1 + i * 0.4))),
    meta:
      lang === "en"
        ? `${6 - (i % 4)} sources, ${31 - i} echoes`
        : `${6 - (i % 4)} 家来源，${31 - i} 条回波`,
    ...(i % 4 === 2 ? { fresh: lang === "en" ? "New" : "新" } : {}),
    // What the others wrote: invented headlines of invented publishers.
    ...(o.wire === true
      ? {
          wire: {
            title: lang === "en" ? "From the sources" : "各方报道",
            items: [
              ["Harbour Gazette", "Sample harbour opens two of its three berths"],
              ["The Quay Post", "Pilots back at work after the storm, port says"],
              [
                "Example Wire",
                "A very long headline from a wire service that runs on and on to show how a line of the list wraps under its publisher",
              ],
              ["Dockside Daily", "Night crossing added"],
            ].map(([source, text], n) => ({
              source: source as string,
              title: { text: text as string, lang: "en" },
              ...(n === 3 ? {} : { href: `${SITE}/a/${i}-${n}` }),
            })),
            all: lang === "en" ? `All ${31 - i} reports` : `全部 ${31 - i} 条报道`,
          },
        }
      : {}),
    ...(o.picture === true
      ? {
          image: {
            src: photo(1600, 900),
            width: 1600,
            height: 900,
            credit: {
              text: lang === "en" ? "Image: example.com" : "图：example.com",
              href: `${SITE}/a/${i}`,
            },
          },
        }
      : {}),
  };
};

const page = (lang: "en" | "zh"): FrontSheetCell[][] => [
  [
    {
      span: 4,
      stories: [
        { story: story(0, lang, { picture: true, paragraphs: 3, wire: true }), role: "lead" },
      ],
    },
    {
      span: 2,
      stories: [
        { story: story(1, lang), role: "main" },
        { story: story(2, lang, { paragraphs: 1 }), role: "sub" },
      ],
    },
  ],
  [
    { span: 2, stories: [{ story: story(3, lang, { picture: true }), role: "main" }] },
    { span: 2, stories: [{ story: story(4, lang), role: "main" }] },
    { span: 2, stories: [], subscribe: true },
  ],
  [
    { span: 3, stories: [{ story: story(5, lang, { paragraphs: 3 }), role: "main", columns: 2 }] },
    {
      span: 3,
      stories: [{ story: story(6, lang, { picture: true, paragraphs: 3 }), role: "main" }],
    },
  ],
  [
    { span: 2, stories: [{ story: story(7, lang, { paragraphs: 1 }), role: "main" }] },
    { span: 4, stories: [{ story: story(8, lang, { paragraphs: 3 }), role: "main", columns: 2 }] },
  ],
];

const subscribe: NonNullable<FrontSheetProps["subscribe"]> = {
  id: "states-sheet-email",
  action: "/subscribe",
  label: "The new waves, by email.",
  placeholder: "you@example.com",
  button: "Subscribe",
  sending: "Sending",
  invalid: "That does not look like an email address.",
  art: "Breaker the gull carrying a letter",
};

const briefs = (lang: "en" | "zh"): NonNullable<FrontSheetProps["briefs"]> => ({
  title: lang === "en" ? "Briefs" : "简讯",
  note:
    lang === "en"
      ? "7 more, by section; the number is the wave height"
      : "另外 7 条，按分类排，左边的数字是浪高",
  groups: [
    {
      name: lang === "en" ? "Models" : "模型",
      count: lang === "en" ? "4 stories" : "4 条",
      from: 9,
      to: 13,
    },
    {
      name: lang === "en" ? "Security" : "安全",
      count: lang === "en" ? "3 stories" : "3 条",
      from: 13,
      to: 16,
    },
  ].map(({ from, to, ...group }) => ({
    ...group,
    rows: Array.from({ length: to - from }, (_, k) => {
      const s = story(from + k, lang);
      return {
        href: s.href,
        title: s.title,
        height: 48 - (from + k) * 2,
        ...(k % 3 === 2 ? {} : { summary: s.deck as { text: string; lang: string } }),
      };
    }),
  })),
});

export default states(FrontSheet, {
  default: { name: "Front page", bands: page("en"), points: 18, subscribe, briefs: briefs("en") },
  banner: { name: "Front page", banner: true, bands: page("en"), points: 18, subscribe },
  zh: {
    name: "头版",
    bands: page("zh"),
    points: 18,
    subscribe: {
      ...subscribe,
      label: "新成的浪，用邮件寄给你。",
      button: "订阅",
      art: "海鸥 Breaker 衔着一封信",
    },
    briefs: briefs("zh"),
  },
  // A section's page: its head over the bands, no form.
  section: {
    name: "Models",
    heading: { page: "Page 2", title: "Models", note: "6 waves up" },
    bands: page("en").slice(0, 1),
    points: 18,
  },
  // A young site: two waves, no email.
  few: {
    name: "Front page",
    bands: [
      [
        { span: 4, stories: [{ story: story(0, "en"), role: "lead" }] },
        { span: 2, stories: [{ story: story(1, "en"), role: "main" }] },
      ],
    ],
    points: 18,
  },
});
