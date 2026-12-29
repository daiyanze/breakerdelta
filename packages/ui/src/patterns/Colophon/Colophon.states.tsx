/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { Colophon, type ColophonProps } from "./Colophon.tsx";

// Sample data after the owner's prototype (2026-12-28). The number of pages
// and the length of a name set the layout, so a long one and a site with
// no edition are states (ADR 0020, section 12).

const pages = (
  names: readonly string[],
  page: (n: number) => string,
): ColophonProps["index"]["pages"] =>
  names.map((label, i) => ({ href: `/section/${i}`, label, page: page(i + 1) }));

const EN = [
  "Front page",
  "Chips",
  "Security",
  "Policy",
  "Agents",
  "Developer tools",
  "Open source",
  "Models",
  "Research",
  "Back issues",
  "Data",
  "Search",
];
const ZH = [
  "头版",
  "算力与芯片",
  "安全",
  "政策与商业",
  "智能体",
  "开发工具",
  "开源",
  "模型",
  "研究",
  "往期",
  "数据",
  "搜索",
];

export default states(Colophon, {
  default: {
    brand: { name: "Breaker Delta", line: "News that several independent sources are reporting." },
    index: { title: "In this issue", pages: pages(EN, (n) => `Page ${n}`) },
    edition: { title: "Thursday, Dec 24", lines: ["16:00 edition", "53 waves"] },
  },
  "no-edition": {
    brand: { name: "Breaker Delta", line: "News that several independent sources are reporting." },
    index: { title: "In this issue", pages: pages(EN, (n) => `Page ${n}`) },
  },
  long: {
    brand: {
      name: "Breaker Delta",
      line: "News that several independent sources are reporting, with the address https://example.com/a-very-long-path-without-a-single-space-in-it to show that a long word breaks.",
    },
    index: {
      title: "In this issue",
      pages: pages(
        [
          "Front page",
          "Everything about internationalisation and its consequences for developer tools",
          "Security",
        ],
        (n) => `Page ${n}`,
      ),
    },
    edition: { title: "Wednesday, September 30", lines: ["16:00 edition", "1,204 waves"] },
  },
  zh: {
    brand: { name: "Breaker Delta", line: "多个独立来源都在报道的新闻。" },
    index: { title: "本期各版", pages: pages(ZH, (n) => `第 ${n} 版`) },
    edition: { title: "12月24日 星期四", lines: ["16:00 版", "53 个浪"] },
  },
});
