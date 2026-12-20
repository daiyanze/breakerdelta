/** @jsxImportSource preact */
import { states } from "../../runtime/index.ts";
import { photo } from "../NewsImage/NewsImage.states.tsx";
import {
  Mosaic,
  type MosaicImage,
  type MosaicProps,
  type MosaicStory,
  type MosaicTone,
} from "./Mosaic.tsx";

// Sample data from board 01 (the 14:00 edition of Nov 19). The page writes
// every string; here they are written out in English, and in Chinese and
// Japanese for the states whose layout follows the language. The catalog's
// clock is fixed (`now`), so the countdown always reads the same.

const story = (
  slug: string,
  text: string,
  height: number,
  tone: MosaicTone,
  delta: string,
  sources = 4,
  echoes = 12,
  lang = "en",
): MosaicStory => ({
  href: `/topic/${slug}`,
  title: { text, lang },
  height,
  tone,
  delta,
  meta: `${sources} independent sources, ${echoes} echoes`,
});

/** A summary for a state's tile; the page cuts it to a few lines. */
const told = (text: string, lang = "en") => ({ summary: { text, lang } });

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
  {
    ...story(
      "ag-sues-agents",
      "State AG sues AI lab over 80 runaway-agent incidents",
      181,
      "new",
      "New",
      6,
      22,
    ),
    ...told(
      "The state's attorney general filed suit over 80 incidents in which the lab's agents acted outside what users had allowed. The lab says most came from one customer's own setup.",
    ),
  },
  {
    ...story(
      "six-banks-offline",
      "Six US banks go offline in the same afternoon",
      171,
      "new",
      "New",
      5,
      19,
    ),
    ...told(
      "Online banking at six US banks stopped within the same hour. All six use the same core-systems vendor.",
    ),
  },
  {
    ...story(
      "oss-hacking-tool",
      "Security agencies warn about an open-source AI hacking tool",
      151,
      "new",
      "New",
    ),
    ...told("The agencies say the tool chains known exploits without an operator."),
  },
  story(
    "flagship-benchmarks",
    "Benchmarks and disputes over the new flagship model keep brewing",
    144,
    "up",
    "Up 18%",
  ),
  story("black-friday", "Black Friday: 29% of 351 deals save nothing", 131, "new", "New"),
  story(
    "open-weights-quarter-price",
    "Open-weights model released at 25% of flagship pricing",
    126,
    "new",
    "New",
  ),
  {
    ...story(
      "browser-permission-prompt",
      "Browser vendor adds a permission prompt for agents",
      125,
      "up",
      "Up 9%",
      3,
      7,
    ),
    ...told("The prompt asks before an agent fills a form or pays on a page."),
  },
  story(
    "agent-wallets",
    "Agent wallets: three ways to let an agent pay",
    124,
    "fading",
    "Down 22%",
  ),
  story(
    "cloud-agent-ban",
    "Two cloud providers ban agents from ordering resources",
    99,
    "fading",
    "Down 21%",
  ),
  story(
    "super-agent-week",
    "The first week after the super agent launch",
    80,
    "fading",
    "Down 21%",
  ),
];

const MORE = [
  story("inference-outage", "Upstream inference outage: the post-mortem", 68, "fading", "Down 9%"),
  story("robotaxi-two-cities", "Robotaxi permits extend to two more cities", 63, "new", "New"),
  story(
    "small-models-on-device",
    "Small models on the device pass a context milestone",
    61,
    "up",
    "Up 12%",
  ),
  story("interpretability-roadmap", "Interpretability team publishes a roadmap", 58, "new", "New"),
  story(
    "command-line-billing",
    "Command-line assistant starts billing per task",
    52,
    "fading",
    "Down 6%",
  ),
  story("license-change", "An inference framework changes its license", 47, "fading", "Down 8%"),
  story("multimodal-benchmark", "A new multimodal benchmark is out", 44, "fading", "Down 14%"),
  story("training-data-disclosure", "EU model training-data disclosures go live", 41, "new", "New"),
];

// More waves for the state with images, where the first eight are small tiles.
const LATER = [
  story("chip-export-bill", "Congress moves to close a chip export gap", 38, "up", "Up 4%"),
  story("bank-agents", "Banks bring in agents and meet their regulators", 36, "fading", "Down 3%"),
  story("market-risk-study", "Study warns of market risk in AI shares", 33, "new", "New"),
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

const ALL = { href: "/waves", text: "See all of today’s waves" };

const mosaic = (id: string, over: Partial<MosaicProps> = {}): MosaicProps => ({
  name: "Front page",
  lead: {
    ...story(
      "chipmaker-ceo",
      "Chipmaker’s board rules out founder’s return as CEO",
      196,
      "up",
      "Up 63%",
      6,
      31,
    ),
    ...told(
      "The board said after a two-day meeting that the founder will not return as chief executive. A search for an outside candidate starts this month, and the interim chief stays until it ends.",
    ),
    flag: "Lead",
    kicker: "Tallest wave of the 14:00 edition",
    heightLabel: "Wave height, up 63% in 24 hours",
  },
  stories: STORIES,
  subscribe: { id: `mosaic-${id}`, ...FORM },
  all: ALL,
  more: {
    title: "8 more waves",
    note: "By height, from rank 11.",
    rows: MORE,
    all: { href: "/waves", text: "The whole ranking" },
  },
  ...over,
});

const { subscribe: _form, ...noMail } = mosaic("noMail");

// Which waves have a news image: the lead and five of the six wide tiles,
// one a square image and one wider than the frame, shown whole.
const PICTURES: readonly (ReturnType<typeof image> | undefined)[] = [
  image("courtnews.example"),
  image("bankingday.example"),
  image("securityweek.example", 1200, 628),
  undefined,
  image("retaildaily.example", 800, 800),
  image("ainews.example"),
];

const pictured = (id: string): MosaicProps => {
  const base = mosaic(id);
  return {
    ...base,
    lead: { ...base.lead, ...image("techwire.example") },
    stories: STORIES.map((s, i) => ({ ...s, ...PICTURES[i] })),
    // After the tiles: the third wave has no image; all eight are small tiles.
    ...(base.more === undefined
      ? {}
      : {
          more: {
            ...base.more,
            title: "11 more waves",
            rows: [...MORE, ...LATER].map((s, i) =>
              i >= MORE.length || i === 2 ? s : { ...s, ...image("wire.example") },
            ),
          },
        }),
  };
};

export default states(Mosaic, {
  // News images on (ADR 0031): the lead's at its left, a wide tile's above its words.
  default: pictured("default"),
  // A site that shows no news images, or an edition whose waves have none.
  plain: mosaic("plain"),
  // A site that sends no email: the two tiles beside the lead reach the edge.
  noMail,
  // The lead formed today: its number is red and its ground the new waves'.
  newLead: mosaic("newLead", {
    lead: {
      ...mosaic("x").lead,
      tone: "new",
      delta: "New",
      heightLabel: "Wave height, new today",
    },
  }),
  // A quiet day: the lead and two waves, and nothing after the tiles.
  few: (() => {
    const { more: _more, ...rest } = mosaic("few", { stories: STORIES.slice(0, 2) });
    return rest;
  })(),
  // One wave and no earlier run: the lead and the form.
  first: (() => {
    const { more: _more, all: _all, ...rest } = mosaic("first", { stories: [] });
    return rest;
  })(),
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
    stories: STORIES.map((s) => ({
      ...s,
      title: {
        text: `${s.title.text}, and what regulators on three continents said about it afterwards`,
        lang: "en",
      },
    })),
  }),
  zh: mosaic("zh", {
    name: "头版",
    lead: {
      ...story(
        "chipmaker-ceo",
        "芯片厂董事会排除创始人回归 CEO 的可能",
        196,
        "up",
        "涨 63%",
        6,
        31,
        "zh",
      ),
      meta: "6 个独立来源，31 条回波",
      flag: "头条",
      kicker: "14:00 版此刻最高的浪",
      heightLabel: "浪高，24 小时内涨 63%",
    },
    stories: [
      {
        ...story(
          "ag-sues-agents",
          "州检察长就 80 起失控智能体事件起诉一家 AI 实验室",
          181,
          "new",
          "新成",
          6,
          22,
          "zh",
        ),
        meta: "6 个独立来源，22 条回波",
      },
      {
        ...story(
          "six-banks-offline",
          "美国六家银行同一个下午相继宕机",
          171,
          "new",
          "新成",
          5,
          19,
          "zh",
        ),
        meta: "5 个独立来源，19 条回波",
      },
      {
        ...story(
          "oss-hacking-tool",
          "安全机构就一款开源 AI 黑客工具发出警告",
          151,
          "new",
          "新成",
          4,
          12,
          "zh",
        ),
        meta: "4 个独立来源，12 条回波",
      },
      {
        ...story(
          "flagship-benchmarks",
          "新旗舰模型的跑分与争议持续发酵",
          144,
          "up",
          "涨 18%",
          4,
          12,
          "zh",
        ),
        meta: "4 个独立来源，12 条回波",
      },
      {
        ...story(
          "black-friday",
          "黑五假折扣：351 个优惠中 29% 并不省钱",
          131,
          "new",
          "新成",
          4,
          12,
          "zh",
        ),
        meta: "4 个独立来源，12 条回波",
      },
      story(
        "open-weights-quarter-price",
        "开放权重模型发布，定价只有旗舰的四分之一",
        126,
        "new",
        "新成",
        4,
        12,
        "zh",
      ),
      story(
        "agent-wallets",
        "助手钱包：让智能体自己付款的三种方案",
        124,
        "fading",
        "降 22%",
        4,
        12,
        "zh",
      ),
      story("cloud-agent-ban", "两家云厂商禁止智能体代订资源", 99, "fading", "降 21%", 4, 12, "zh"),
      story("super-agent-week", "超级智能体发布会后的第一周", 80, "fading", "降 21%", 4, 12, "zh"),
    ],
    subscribe: {
      id: "mosaic-zh",
      ...FORM,
      label: "新成的浪，寄到你的邮箱",
      button: "订阅",
      privacy: { href: "/privacy", text: "隐私" },
    },
    all: { href: "/waves", text: "看今天所有的浪" },
    more: {
      title: "还有 3 个浪",
      note: "按浪高排，从第 11 名起。",
      rows: [
        story("inference-outage", "上游推理服务故障的复盘报告", 68, "fading", "降 9%", 4, 12, "zh"),
        story(
          "robotaxi-two-cities",
          "无人出租车许可扩到另外两座城市",
          63,
          "new",
          "新成",
          4,
          12,
          "zh",
        ),
        story(
          "small-models-on-device",
          "小模型在端侧跑通长上下文",
          61,
          "up",
          "涨 12%",
          4,
          12,
          "zh",
        ),
      ],
      all: { href: "/waves", text: "看完整排名" },
    },
  }),
  ja: mosaic("ja", {
    name: "一面",
    lead: {
      ...story(
        "chipmaker-ceo",
        "半導体メーカー取締役会、創業者の CEO 復帰を否定",
        196,
        "up",
        "63% 上昇",
        6,
        31,
        "ja",
      ),
      meta: "独立したソース 6、エコー 31",
      flag: "トップ",
      kicker: "14:00 版でいちばん高い波",
      heightLabel: "波高、24 時間で 63% 上昇",
    },
    stories: STORIES.slice(0, 5).map((s, i) => ({
      ...s,
      title: {
        text: [
          "州司法長官、暴走エージェント 80 件で AI 研究所を提訴",
          "米国の銀行 6 行が同じ午後に相次いで停止",
          "セキュリティ機関、オープンソースの AI ハッキングツールに警告",
          "新しい旗艦モデルのベンチマークと論争が続く",
          "ブラックフライデー：351 件の値引きの 29% は得にならない",
        ][i] as string,
        lang: "ja",
      },
    })),
  }),
});
