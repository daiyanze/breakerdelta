/** @jsxImportSource preact */
import { states } from "../../runtime/index.ts";
import { FrontBlocks, type FrontBlocksProps } from "./FrontBlocks.tsx";

// Sample data from board 01, written out in English, and in Chinese for the
// state whose layout follows the language.

const en = (text: string) => ({ text, lang: "en" });
const zh = (text: string) => ({ text, lang: "zh" });
const topic = (slug: string) => `/topic/${slug}`;

const base = {
  early: {
    title: "Before the mainstream press",
    unit: "hours",
    items: [
      {
        href: topic("browser-prompt"),
        hours: 63,
        title: en("Browser vendor adds a prompt for agents"),
      },
      { href: topic("airline-ban"), hours: 43, title: en("Airline bans booking by agents") },
      { href: topic("oss-tool"), hours: 21, title: en("Agencies warn about a hacking tool") },
      {
        href: topic("open-weights"),
        hours: 9,
        title: en("Open weights at a quarter of the price"),
      },
    ],
  },
  guide: {
    title: en("A founder stays out, and agents meet their first limits"),
    label: "Daily, weekly, monthly",
    links: [
      { href: "/reports/daily", text: "Daily" },
      { href: "/reports/weekly", text: "Weekly" },
      { href: "/reports/monthly", text: "Monthly" },
    ],
    paragraphs: [
      {
        text: en("Much of the rest was about what agents may do without asking."),
        waves: [
          { href: topic("ag-sues"), height: 181, title: en("AI lab sued over agents") },
          { href: topic("airline-ban"), height: 99, title: en("Airline bans agents") },
          { href: topic("wallet"), height: 124, title: en("An assistant's wallet") },
        ],
      },
      {
        text: en("Two stories were about things failing."),
        waves: [
          { href: topic("six-banks"), height: 171, title: en("Six banks offline") },
          { href: topic("oss-tool"), height: 151, title: en("AI hacking tool warning") },
        ],
      },
    ],
  },
  week: {
    title: "Tallest this week",
    items: [
      { href: topic("flagship"), height: 262, title: en("The flagship model's benchmarks") },
      { href: topic("chipmaker"), height: 205, title: en("Chipmaker rules out its founder") },
      { href: topic("ag-sues"), height: 181, title: en("AI lab sued over agents") },
    ],
  },
  sections: {
    title: "Top of each section",
    items: [
      { id: "section-models", name: "Models", href: topic("flagship"), title: en("Benchmarks") },
      { id: "section-agents", name: "Agents", href: topic("wallet"), title: en("A wallet") },
      {
        id: "section-infrastructure-chips",
        name: "Infrastructure and chips",
        href: topic("chipmaker"),
        title: en("Chipmaker's board rules out the founder's return as chief executive"),
      },
      { id: "section-security", name: "Security", href: topic("six-banks"), title: en("Banks") },
    ],
  },
  launches: {
    id: "band-launches",
    title: "New launches",
    items: [
      {
        href: "https://example.com/launch/l1",
        title: en("Tinkerpad, a notebook that runs your prompts side by side"),
        note: en("Runs one prompt on several models; free to try."),
        meta: "Product Hunt",
      },
      {
        href: "https://example.com/launch/l2",
        title: en("Sloop, a local agent that reads your shell history"),
        meta: "Hacker News, heat 412",
      },
      {
        href: "https://example.com/launch/l3",
        title: en("tiny-vision: a small model that runs in the browser"),
        note: en("A 300M vision model with no server."),
        meta: "GitHub, heat 1821",
      },
    ],
  },
} satisfies FrontBlocksProps;

export default states(FrontBlocks, {
  default: base,
  // No guide yet: the reports' name and their links.
  noGuide: {
    ...base,
    guide: { ...base.guide, title: en("Daily, weekly, monthly"), paragraphs: [] },
  },
  // No category on any wave: the week's waves have the row.
  weekOnly: { week: base.week },
  // An earlier edition's page: what belongs to that run only.
  past: { early: base.early, launches: base.launches },
  zh: {
    early: {
      title: "比主流媒体早",
      unit: "小时",
      items: [
        { href: topic("browser-prompt"), hours: 63, title: zh("浏览器厂商给智能体加上权限提示") },
        { href: topic("airline-ban"), hours: 43, title: zh("航空公司禁止 AI 智能体订票") },
      ],
    },
    guide: {
      ...base.guide,
      title: zh("创始人不回归，智能体第一次碰到边界"),
      label: "日报、周报、月报",
      links: [
        { href: "/reports/daily", text: "日报" },
        { href: "/reports/weekly", text: "周报" },
        { href: "/reports/monthly", text: "月报" },
      ],
      paragraphs: [
        {
          text: zh("其余的内容大多在问同一件事：智能体不经询问可以做什么。"),
          waves: [{ href: topic("ag-sues"), height: 181, title: zh("AI 实验室因智能体被诉") }],
        },
      ],
    },
    sections: {
      title: "各板块第一",
      items: [
        {
          id: "section-infrastructure-chips",
          name: "算力与芯片",
          href: topic("chipmaker"),
          title: zh("芯片厂董事会排除创始人回归"),
        },
      ],
    },
  },
});
