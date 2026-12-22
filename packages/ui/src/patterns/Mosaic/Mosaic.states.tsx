/** @jsxImportSource preact */
import { states } from "../../runtime/index.ts";
import { photo } from "../NewsImage/NewsImage.states.tsx";
import { Mosaic, type MosaicImage, type MosaicProps, type MosaicStory } from "./Mosaic.tsx";

// Sample data from board 01 (the 14:00 edition of Nov 19). The page writes
// every string; here they are written out in English, and in Chinese and
// Japanese for the states whose layout follows the language.

const POINTS = 25;

/** A day of heights that ends at `last`: `n` points on one smooth climb from `from`. */
const climb = (from: number, last: number, n = POINTS): number[] =>
  Array.from({ length: n }, (_, i) => {
    const x = n === 1 ? 1 : i / (n - 1);
    return Math.round(from + (last - from) * x * x * (3 - 2 * x));
  });

const story = (
  slug: string,
  text: string,
  height: number,
  trend: readonly number[],
  meta: string,
  said?: string,
  lang = "en",
): MosaicStory => ({
  href: `/topic/${slug}`,
  title: { text, lang },
  height,
  trend,
  meta,
  ...(said === undefined ? {} : { summary: { text: said, lang } }),
});

// Never a real news image (ADR 0031): `NewsImage`'s drawn harbour, as a data address.
const image = (host: string, w = 1200, h = 675): { image: MosaicImage } => ({
  image: {
    src: photo(w, h),
    width: w,
    height: h,
    credit: { text: `Image: ${host}`, href: `https://${host}/story` },
  },
});

const STORIES: MosaicStory[] = [
  story(
    "ag-sues-agents",
    "State AG sues AI lab over 80 runaway-agent incidents",
    181,
    climb(40, 181, 7),
    "6 sources",
    "The state's attorney general filed suit over 80 incidents in which the lab's agents acted outside what users had allowed.",
  ),
  story(
    "six-banks-offline",
    "Six US banks go offline in the same afternoon",
    171,
    climb(90, 171, 5),
    "5 sources",
    "Online banking at six US banks stopped within the same hour.",
  ),
  story(
    "flagship-benchmarks",
    "Benchmarks and disputes over the new flagship model keep brewing",
    144,
    climb(66, 144),
    "4 sources, up 118%",
    "Three groups published results that do not agree.",
  ),
  story(
    "black-friday",
    "Black Friday: 29% of 351 deals save nothing",
    131,
    climb(20, 131, 4),
    "4 sources",
  ),
  story(
    "open-weights-quarter-price",
    "Open-weights model released at 25% of flagship pricing",
    126,
    [126],
    "3 sources",
    "The weights are free to download, and the hosted price is a quarter of the flagship's.",
  ),
];

const ROWS = [
  story("robotaxi-two-cities", "Robotaxi permits extend to two more cities", 63, [], ""),
  story("small-models-on-device", "Small models pass a context milestone", 61, [], ""),
  story("interpretability-roadmap", "Interpretability team publishes a roadmap", 58, [], ""),
  story("training-data-disclosure", "EU model training-data disclosures go live", 41, [], ""),
];

const FORM = {
  action: "/subscribe",
  label: "New waves, sent to your inbox.",
  placeholder: "you@example.com",
  button: "Subscribe",
  sending: "Sending…",
  invalid: "That is not a complete email address. Check the part after the @.",
  privacy: { href: "/privacy", text: "Privacy" },
};

const mosaic = (id: string, over: Partial<MosaicProps> = {}): MosaicProps => ({
  name: "Front page",
  lead: {
    ...story(
      "chipmaker-ceo",
      "Chipmaker’s board rules out founder’s return as CEO",
      196,
      [...climb(120, 132, 12), ...climb(131, 196, 13)],
      "6 sources",
      "The board said after a two-day meeting that the founder will not return as chief executive.",
    ),
    heightLabel: "Up 63% in 24 hours",
  },
  title: "Rising now",
  stories: STORIES,
  rows: ROWS,
  points: POINTS,
  subscribe: { id: `mosaic-${id}`, ...FORM },
  all: { href: "/waves", text: "See all 16 waves" },
  ...over,
});

const { subscribe: _form, ...noMail } = mosaic("noMail");

// The lead and three stories have an image: one square, one wider than the frame, shown whole.
const PICTURES: readonly (ReturnType<typeof image> | undefined)[] = [
  image("courtnews.example"),
  image("bankingday.example", 1200, 628),
  image("ainews.example", 800, 800),
];

export default states(Mosaic, {
  // News images on (ADR 0031): the lead's at its right, a story's beside its number.
  default: (() => {
    const base = mosaic("default");
    return {
      ...base,
      lead: { ...base.lead, ...image("techwire.example") },
      stories: STORIES.map((s, i) => ({ ...s, ...PICTURES[i] })),
    };
  })(),
  // A site that shows no news images, or an edition whose waves have none.
  plain: mosaic("plain"),
  // A site that sends no email: a sixth story where the form would be.
  noMail: {
    ...noMail,
    stories: [
      ...STORIES,
      story(
        "browser-permission-prompt",
        "Browser vendor adds a permission prompt for agents",
        125,
        climb(80, 125),
        "3 sources, up 9%",
      ),
    ],
  },
  // An earlier edition's page: the lead says which, and the link leads back.
  past: mosaic("past", {
    lead: { ...mosaic("x").lead, kicker: "Tallest wave of the 11:00 edition, Nov 19" },
    title: "More waves",
    all: { href: "/", text: "Back to the latest edition" },
  }),
  // A quiet day: the lead and two waves, and nothing after them.
  few: mosaic("few", { stories: STORIES.slice(0, 2), rows: [] }),
  // One wave: the lead and the form.
  first: mosaic("first", { stories: [], rows: [] }),
  // After a post, the form's answer in its tile.
  sent: mosaic("sent", {
    subscribe: {
      id: "mosaic-sent",
      ...FORM,
      answer: {
        kind: "sent",
        title: "Check your inbox.",
        text: "We sent a link to reader@example.com. Open it within 48 hours to confirm.",
        again: { href: "/", text: "Use a different address" },
      },
    },
  }),
  long: mosaic("long", {
    lead: {
      ...mosaic("x").lead,
      title: {
        text: "Chipmaker’s board, after an extraordinary all-night meeting, rules out any return of its founder as chief executive and names an interim successor from outside",
        lang: "en",
      },
    },
    stories: STORIES.map((s, i) => ({
      ...s,
      ...PICTURES[i],
      title: {
        text: `${s.title.text}, and what regulators on three continents said about it afterwards`,
        lang: "en",
      },
    })),
  }),
  zh: mosaic("zh", {
    name: "头版",
    title: "新起的浪",
    lead: {
      ...story(
        "chipmaker-ceo",
        "芯片厂董事会排除创始人回归 CEO 的可能",
        196,
        mosaic("x").lead.trend,
        "6 个来源",
        "董事会在两天的会议后表示，创始人不会回任首席执行官。",
        "zh",
      ),
      ...image("techwire.example"),
      heightLabel: "24 小时涨 63%",
    },
    stories: [
      {
        ...story(
          "ag-sues-agents",
          "州检察长就 80 起失控智能体事件起诉一家 AI 实验室",
          181,
          climb(40, 181, 7),
          "6 个来源",
          "州检察长就 80 起智能体越权行事的事件提起诉讼。",
          "zh",
        ),
        ...image("courtnews.example"),
      },
      story(
        "six-banks-offline",
        "美国六家银行同一个下午相继宕机",
        171,
        climb(90, 171, 5),
        "5 个来源",
        "六家美国银行的网上银行在同一个小时内中断。",
        "zh",
      ),
      story(
        "flagship-benchmarks",
        "新旗舰模型的跑分与争议持续发酵",
        144,
        climb(66, 144),
        "4 个来源，涨 118%",
        undefined,
        "zh",
      ),
    ],
    rows: [
      story("robotaxi-two-cities", "无人出租车许可扩到另外两座城市", 63, [], "", undefined, "zh"),
      story("small-models-on-device", "小模型在端侧跑通长上下文", 61, [], "", undefined, "zh"),
    ],
    subscribe: {
      id: "mosaic-zh",
      ...FORM,
      label: "新成的浪，寄到你的邮箱。",
      button: "订阅",
      privacy: { href: "/privacy", text: "隐私" },
    },
    all: { href: "/waves", text: "看全部 16 个浪" },
  }),
  ja: mosaic("ja", {
    name: "一面",
    title: "いま立ち上がる波",
    lead: {
      ...story(
        "chipmaker-ceo",
        "半導体メーカー取締役会、創業者の CEO 復帰を否定",
        196,
        mosaic("x").lead.trend,
        "ソース 6",
        "取締役会は二日間の会議のあと、創業者が最高経営責任者に戻ることはないと述べた。",
        "ja",
      ),
      heightLabel: "24 時間で 63% 上昇",
    },
    stories: [
      story(
        "ag-sues-agents",
        "州司法長官、暴走エージェント 80 件で AI 研究所を提訴",
        181,
        climb(40, 181, 7),
        "ソース 6",
        undefined,
        "ja",
      ),
      story(
        "six-banks-offline",
        "米国の銀行 6 行が同じ午後に相次いで停止",
        171,
        climb(90, 171, 5),
        "ソース 5",
        undefined,
        "ja",
      ),
    ],
    rows: [],
    all: { href: "/waves", text: "16 の波をすべて見る" },
  }),
});
