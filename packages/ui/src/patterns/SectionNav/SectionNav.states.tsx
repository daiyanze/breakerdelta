/** @jsxImportSource preact */
import { states } from "../../runtime/index.ts";
import {
  SectionNav,
  type SectionNavItem,
  type SectionNavProps,
  type SectionNavWave,
} from "./SectionNav.tsx";

// Sample data from board 01 (the 14:00 edition of Nov 19), written out in
// English, and in Chinese and Japanese for the states that follow the language.

const wave = (
  slug: string,
  text: string,
  height: number,
  isNew = false,
  lang = "en",
): SectionNavWave => ({
  href: `/topic/${slug}`,
  title: { text, lang },
  height,
  isNew,
});

/** A section as the bar takes it: its place on the page and the panel's link. */
const section = (
  key: string,
  name: string,
  count: string,
  waves: SectionNavWave[],
  all = "See this section",
  toggle = `${name}: show its waves`,
): SectionNavItem => ({ key, name, href: `#section-${key}`, toggle, count, all, waves });

const base: SectionNavProps = {
  label: "Sections",
  leadLabel: "Tallest wave",
  moreLabel: "Also in this section",
  heightLabel: "Wave height",
  sections: [
    section("models", "Models", "3 waves", [
      wave("flagship-benchmarks", "Benchmarks and disputes over the new flagship model", 144),
      wave("small-models", "Small models run long contexts on the device", 61),
      wave("multimodal-eval", "A new baseline for multimodal evaluation", 44),
    ]),
    section("agents", "Agents", "4 waves", [
      wave("assistant-wallet", "Assistant wallets: three ways an agent pays for you", 124),
      wave("cloud-agents", "Two clouds ban agents from reselling compute", 99),
      wave("agent-week", "A week after the super-agent launch", 80),
      wave("agent-registry", "A public registry for agent tool servers opens", 49),
    ]),
    section("developer-tools", "Developer tools", "2 waves", [
      wave("browser-permissions", "Browser vendor adds a permissions prompt for agents", 74),
      wave("cli-billing", "A command-line assistant starts billing per task", 52),
    ]),
    section("open-source", "Open source", "2 waves", [
      wave(
        "open-weights",
        "Open-weights model ships at a quarter of the flagship's price",
        126,
        true,
      ),
      wave("framework-license", "An inference framework changes its licence", 47),
    ]),
    section("research", "Research", "1 wave", [
      wave("interpretability-map", "Interpretability team publishes a circuit map", 58, true),
    ]),
    section("infrastructure-chips", "Infrastructure and chips", "2 waves", [
      wave("chipmaker-ceo", "Chipmaker's board rules out the founder's return as CEO", 196),
      wave("inference-outage", "Postmortem of last week's inference outage", 68),
    ]),
    section("security", "Security", "2 waves", [
      wave("six-banks-offline", "Six US banks go offline in the same afternoon", 171, true),
      wave(
        "oss-hacking-tool",
        "Security agencies warn about an open-source AI hacking tool",
        151,
        true,
      ),
    ]),
    section("policy-business", "Policy and business", "3 waves", [
      wave("ag-sues-agents", "State AG sues AI lab over 80 runaway-agent incidents", 181, true),
      wave("black-friday", "Black Friday: 29% of 351 deals save nothing", 131, true),
      wave("robotaxi", "Robotaxi permit expands to two more cities", 63),
    ]),
  ],
};

export default states(SectionNav, {
  default: base,
  open: {
    ...base,
    open: "models",
    sections: base.sections.map((s, i) =>
      i === 0
        ? {
            ...s,
            waves: s.waves.map((w, j) =>
              j === 0
                ? {
                    ...w,
                    summary: {
                      text: "Independent benchmark runs put the new model ahead on coding and behind on long documents. Developers also object to the higher price and to the older model being retired early.",
                      lang: "en",
                    },
                  }
                : w,
            ),
          }
        : s,
    ),
  },
  launches: {
    ...base,
    open: "launches",
    sections: [
      {
        key: "launches",
        name: "New launches",
        href: "#band-launches",
        toggle: "New launches: show them",
        count: "5 launches",
        all: "See all launches",
        leadLabel: "Top launch",
        moreLabel: "Also new",
        waves: [
          {
            href: "https://example.com/launch/l1",
            title: {
              text: "Tinkerpad — a notebook that runs your prompts side by side",
              lang: "en",
            },
            isNew: false,
          },
          {
            href: "https://example.com/launch/l2",
            title: {
              text: "Show HN: Sloop, a local agent that reads your shell history",
              lang: "en",
            },
            isNew: false,
          },
          {
            href: "https://example.com/launch/l3",
            title: {
              text: "example-org/tiny-vision: a 300M vision model in the browser",
              lang: "en",
            },
            isNew: false,
          },
        ],
      },
      ...base.sections.slice(0, 3),
    ],
  },
  few: { ...base, sections: base.sections.slice(5, 7) },
  one: { ...base, sections: base.sections.slice(4, 5) },
  many: {
    ...base,
    sections: base.sections.map((s, i) =>
      i === 1
        ? {
            ...s,
            count: "8 waves",
            waves: [
              ...s.waves,
              wave("agent-evals", "A shared test for agents that browse", 41),
              wave("agent-inbox", "An inbox that answers itself, and who reads it", 37, true),
              wave("agent-pricing", "Agents billed by the task, not the token", 33),
              wave("agent-outage", "A day without the largest agent platform", 29),
            ],
          }
        : s,
    ),
  },
  long: {
    ...base,
    sections: base.sections.map((s, i) =>
      i === 1
        ? {
            ...s,
            waves: s.waves.map((w, j) =>
              j === 0
                ? {
                    ...w,
                    title: {
                      text: "Assistant wallets arrive at three of the largest chat products in one week, and each lets an agent pay on your behalf in a different way",
                      lang: "en",
                    },
                  }
                : w,
            ),
          }
        : s,
    ),
  },
  zh: {
    label: "板块",
    leadLabel: "最高的浪",
    moreLabel: "这个板块还有",
    heightLabel: "浪高",
    open: "security",
    sections: [
      section(
        "security",
        "安全",
        "2 个浪",
        [
          wave("six-banks-offline", "美国六家银行同一个下午相继宕机", 171, true, "zh-Hans"),
          wave("oss-hacking-tool", "安全机构就一款开源 AI 黑客工具发出警告", 151, true, "zh-Hans"),
        ],
        "看这个板块",
        "安全：展开这个板块的浪",
      ),
      section(
        "models",
        "模型",
        "1 个浪",
        [wave("flagship-benchmarks", "新旗舰模型的跑分与争议持续发酵", 144, false, "zh-Hans")],
        "看这个板块",
        "模型：展开这个板块的浪",
      ),
    ],
  },
  ja: {
    label: "セクション",
    leadLabel: "最も高い波",
    moreLabel: "このセクションのほかの波",
    heightLabel: "波の高さ",
    open: "security",
    sections: [
      section(
        "security",
        "セキュリティ",
        "波 2 件",
        [
          wave("six-banks-offline", "米 6 銀行が同じ午後に相次いで停止", 171, true, "ja"),
          wave("oss-hacking-tool", "オープンソースの AI ハッキングツールに警告", 151, true, "ja"),
        ],
        "このセクションを見る",
        "セキュリティ：このセクションの波を表示",
      ),
      section(
        "models",
        "モデル",
        "波 1 件",
        [wave("flagship-benchmarks", "新フラッグシップモデルのベンチマーク論争", 144, false, "ja")],
        "このセクションを見る",
        "モデル：このセクションの波を表示",
      ),
    ],
  },
});
