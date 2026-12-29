/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { SubscribeForm } from "../SubscribeForm/SubscribeForm.tsx";
import { LandingFront, type LandingFrontProps } from "./LandingFront.tsx";

// Text from the landing strings (`apps/landing/src/core/strings/`); the
// waves, their figures and the addresses are invented samples. The text's
// length sets the layout, so long text and each language are states (ADR
// 0020, section 12).
const BEAT = "https://ai-tech.example.org";
const TREND = [0, 12, 40, 96, 131, 150, 158, 160, 161, 163, 166, 170, 172, 175, 180, 184, 188, 190];

const form = (label: string, placeholder: string, button: string) => (
  <SubscribeForm
    id="states-subscribe"
    action="/signup"
    label={label}
    placeholder={placeholder}
    button={button}
    sending="Sending"
    invalid="That does not look like an email address."
  />
);

const en: LandingFrontProps = {
  banner: ["Catch waves", "before they break"],
  deck: "One outlet reporting is an echo. Two independent outlets on the same story make a wave. Every hour this paper reads where news starts and puts the rising waves on its front page.",
  article: {
    title: "How this paper measures a wave",
    paragraphs: [
      "When a story first appears, one outlet has it. It may be big, or forgotten by tomorrow. We write it down and call it an echo.",
      "When a second, unrelated outlet reports it too, it becomes a wave. Each outlet after that makes the wave taller; when nobody follows, it slowly goes flat.",
      "Code alone computes the height. The model only groups reports about the same thing and writes a short summary.",
    ],
    actions: [
      { href: `${BEAT}/`, label: "Open the AI and tech beat" },
      { href: `${BEAT}/about#height`, label: "How height is computed" },
    ],
  },
  wave: {
    label: "The tallest wave right now, and its height over the last day",
    kicker: "The tallest wave right now",
    headline: { text: "A sample harbour reopens after the storm", href: `${BEAT}/topic/a` },
    stamp: "Wave",
    facts: ["6 independent sources, 31 echoes", "Height 190"],
    trend: TREND,
    points: 24,
    caption: "Wave height over the last 24 hours, measured every hour.",
  },
  news: {
    title: "Today's news",
    lead: {
      headline: { text: "A sample harbour reopens after the storm", href: `${BEAT}/topic/a` },
      summary:
        "An invented summary of an invented story: the harbour board said on Tuesday that ships may come in again, two days after the storm closed the gates.",
      meta: "6 independent sources, 31 echoes",
    },
    more: [
      {
        headline: { text: "A sample ferry line adds a night crossing", href: `${BEAT}/topic/b` },
        meta: "4 independent sources, 14 echoes",
      },
      {
        headline: { text: "Un phare d'exemple rallumé", lang: "fr", href: `${BEAT}/topic/c` },
        meta: "5 independent sources, 12 echoes",
      },
      {
        headline: { text: "A sample fish market moves indoors", href: `${BEAT}/topic/d` },
        meta: "4 independent sources, 9 echoes",
      },
    ],
    front: { href: `${BEAT}/`, label: "Read the whole front page" },
  },
  coupon: {
    title: "Coupon",
    form: form(
      "Fill in your address and the gull brings new waves to your inbox.",
      "you@example.com",
      "Subscribe",
    ),
    fine: "No need to cut it out. Every mail has an unsubscribe link.",
  },
  sea: {
    title: "Sea report",
    figures: [
      { value: "16", label: "waves up" },
      { value: "5", label: "new today" },
      { value: "190", label: "tallest wave" },
    ],
    note: "Choppy. A crowded front page today.",
  },
  notices: {
    title: "Classifieds",
    items: [
      {
        title: "The front page is public JSON",
        text: "No key. Take it and use it.",
        code: `curl ${BEAT}/api/v1/board`,
        codeLabel: "Command to run",
      },
      {
        title: "A line for agents",
        text: "Add the address to an MCP client and it can look up today's waves.",
        code: `${BEAT}/mcp`,
        codeLabel: "Address",
      },
      {
        title: "Run a paper of your own",
        text: "Open source, Apache-2.0. One machine of your own is enough.",
        code: "bun install && bun run local",
        codeLabel: "Command to run",
      },
    ],
    copy: { label: "Copy", copied: "Copied", failed: "Not copied" },
  },
  index: {
    title: "Index",
    rows: [
      {
        link: { href: `${BEAT}/`, label: "AI and tech" },
        note: "Models, chips, agents, and the companies behind them.",
        live: "Live",
      },
      {
        link: { href: "https://example.com/repository", label: "Your own beat" },
        note: "Read how on GitHub",
      },
      {
        link: { href: `${BEAT}/reports`, label: "Daily, weekly and monthly reports" },
        note: "Every back issue",
      },
      {
        link: { href: "https://docs.example.org/", label: "Docs" },
        note: "Deploying, the API, how it works",
      },
    ],
  },
};

// The board did not answer: no picture, no news, no sea report; no beat sends mail.
const { wave: _wave, news: _news, sea: _sea, ...bare } = en;

export default states(LandingFront, {
  default: en,
  noBoard: {
    ...bare,
    coupon: {
      title: "Coupon",
      text: "Mail is not open yet. The Atom feed is.",
      feed: { href: `${BEAT}/feed.xml`, label: "Atom feed" },
      fine: "No need to cut it out. Every mail has an unsubscribe link.",
    },
  },
  long: {
    ...en,
    banner: ["Catch every single wave", "a long time before it finally breaks on the shore"],
    wave: {
      ...(en.wave as NonNullable<LandingFrontProps["wave"]>),
      headline: {
        text: "A sample harbour with an internationalisation-length name reopens after the longest storm anyone in the invented town can remember",
        href: `${BEAT}/topic/a`,
      },
      // A wave three runs old: the chart is narrower.
      trend: [40, 96, 131],
    },
    index: {
      title: "Index",
      rows: [
        {
          link: {
            href: `${BEAT}/`,
            label: "A beat with a very long name that does not fit one line on a phone",
          },
          note: "A line about the beat that is long as well, so the row wraps under its name instead of pushing the page wider.",
          live: "Live",
        },
        ...en.index.rows.slice(1),
      ],
    },
  },
  zh: {
    ...en,
    banner: ["在浪破之前，", "先看见它"],
    deck: "一家在报是回波，两家独立的媒体都在报，才算浪。本报每小时读一遍新闻的源头，把正在涨的浪排上头版。",
    article: {
      title: "本报怎么量一道浪",
      paragraphs: [
        "消息刚出来的时候，只有一家在报。它可能是大事，也可能明天就没人记得。本报先把它记下，叫回波。",
        "等第二家互不相干的媒体也报了，它就成了浪。再往后，每多一家，浪就高一截；没人跟了，浪就慢慢退。",
        "浪高全由程序来算。模型只管把说同一件事的报道归到一起，再写一段摘要。",
      ],
      actions: [
        { href: `${BEAT}/zh-hans/`, label: "打开 AI 与科技版" },
        { href: `${BEAT}/zh-hans/about#height`, label: "浪高怎么算" },
      ],
    },
    wave: {
      label: "此刻最高的一道浪，和它过去一天的浪高",
      kicker: "此刻最高的浪",
      headline: { text: "示例港口在风暴过后重新开放", href: `${BEAT}/zh-hans/topic/a` },
      stamp: "成浪",
      facts: ["6 个独立来源，31 条回波", "浪高 190"],
      trend: TREND,
      points: 24,
      caption: "过去 24 小时的浪高，每小时量一次。",
    },
    news: {
      title: "今日要闻",
      lead: {
        headline: { text: "示例港口在风暴过后重新开放", href: `${BEAT}/zh-hans/topic/a` },
        summary: "这是一段编出来的摘要：港务局周二说，船只可以重新进港，此前风暴让闸门关了两天。",
        meta: "6 个独立来源，31 条回波",
      },
      more: [
        {
          headline: { text: "示例渡轮航线加开夜班", href: `${BEAT}/zh-hans/topic/b` },
          meta: "4 个独立来源，14 条回波",
        },
        {
          headline: { text: "示例鱼市搬进室内", href: `${BEAT}/zh-hans/topic/d` },
          meta: "4 个独立来源，9 条回波",
        },
      ],
      front: { href: `${BEAT}/zh-hans/`, label: "看完整头版" },
    },
    coupon: {
      title: "订阅券",
      form: form("填好地址，海鸥把新成的浪送到你的邮箱。", "you@example.com", "订阅"),
      fine: "不用真的剪下来。每封邮件底下都能退订。",
    },
    sea: {
      title: "今日海况",
      figures: [
        { value: "16", label: "个浪" },
        { value: "5", label: "今天新成" },
        { value: "190", label: "最高的浪" },
      ],
      note: "大浪。今天的头版很挤。",
    },
    notices: {
      title: "分类广告",
      items: [
        {
          title: "头版是公开的 JSON",
          text: "不用密钥，拿去就用。",
          code: `curl ${BEAT}/api/v1/board`,
          codeLabel: "运行命令",
        },
        {
          title: "智能体专线",
          text: "把地址加进 MCP 客户端，它就能查今天的浪。",
          code: `${BEAT}/mcp`,
          codeLabel: "地址",
        },
        {
          title: "自己办一份报",
          text: "开源，Apache-2.0。一台自己的机器就够。",
          code: "bun install && bun run local",
          codeLabel: "运行命令",
        },
      ],
      copy: { label: "复制", copied: "已复制", failed: "没有复制上" },
    },
    index: {
      title: "各版索引",
      rows: [
        {
          link: { href: `${BEAT}/zh-hans/`, label: "AI 与科技" },
          note: "模型、芯片、智能体，以及它们背后的公司。",
          live: "运行中",
        },
        {
          link: { href: "https://example.com/repository", label: "你自己的版面" },
          note: "到 GitHub 看做法",
        },
        {
          link: { href: `${BEAT}/zh-hans/reports`, label: "日报、周报、月报" },
          note: "往期都在",
        },
        {
          link: { href: "https://docs.example.org/zh-hans/", label: "文档" },
          note: "部署、接口、原理",
        },
      ],
    },
  },
  ja: {
    ...en,
    banner: ["波が砕ける前に、", "つかまえる"],
    deck: "一社だけの報道はエコー。独立した二社が同じ話を報じて、はじめて波になります。本紙は毎時、ニュースの出どころを読み、高まっている波を一面に並べます。",
    article: {
      title: "本紙の波の測り方",
      paragraphs: [
        "ニュースが出たばかりのとき、報じているのは一社だけです。大きな話かもしれないし、明日には忘れられているかもしれません。本紙はまずそれを記録し、エコーと呼びます。",
        "関係のない二社目も報じると、それは波になります。その後は一社増えるごとに波が高くなり、誰も続かなければ、ゆっくり引いていきます。",
        "波の高さはすべてコードが計算します。モデルの仕事は、同じ話の報道をまとめ、短い要約を書くことだけです。",
      ],
      actions: [
        { href: `${BEAT}/ja/`, label: "AI・テック版を開く" },
        { href: `${BEAT}/ja/about#height`, label: "高さの計算方法" },
      ],
    },
  },
});
