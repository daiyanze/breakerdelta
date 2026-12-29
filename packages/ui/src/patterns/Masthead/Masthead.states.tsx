/** @jsxImportSource dicranum */

import ThemeSwitch from "../../primitives/ThemeSwitch/ThemeSwitch.island.tsx";
import { states } from "../../runtime/index.ts";
import { LanguageMenu } from "../LanguageMenu/LanguageMenu.tsx";
import { Masthead, type MastheadBeats, type MastheadLink } from "./Masthead.tsx";

const PATHS = ["/", "/changes", "/echoes", "/record", "/sources", "/about"];

const nav = (labels: readonly string[], current = 0): MastheadLink[] =>
  labels.map((label, i) => ({ href: PATHS[i] ?? "/", label, current: i === current }));

const EN = ["Front page", "Changes", "Echoes", "Track record", "Sources", "About"];
const ZH = ["头版", "变化", "回波", "战绩", "来源", "关于"];
const JA = ["一面", "変更", "エコー", "的中記録", "ソース", "概要"];

const en = { home: "/", name: "Breaker Delta", navLabel: "Main", sectionsLabel: "Sections" };

const LANDING = ["Beats", "How it works", "Track record", "Run your own"];
const landing = (labels: readonly string[]): MastheadLink[] =>
  labels.map((label, i) => ({ href: ["#beats", "#how", "#record", "#run"][i] ?? "#", label }));
function beatMenu(lang: "en" | "zh" | "ja"): MastheadBeats {
  const text = {
    en: [
      "Beats",
      "Beat: AI and tech",
      "AI and tech",
      "You are here",
      "The sea",
      "Tides, ships and the ports between them.",
      "All beats at breakerdelta.com",
    ],
    zh: [
      "版面",
      "版面：AI 与科技",
      "AI 与科技",
      "你在这里",
      "海洋",
      "潮汐、船只和它们之间的港口。",
      "breakerdelta.com 上的全部版面",
    ],
    ja: [
      "版",
      "版：AI とテック",
      "AI とテック",
      "表示中の版",
      "海",
      "潮、船、そしてそのあいだの港。",
      "breakerdelta.com のすべての版",
    ],
  }[lang];
  const [heading, label, here, hereLine, sea, seaLine, all] = text as [
    string,
    string,
    string,
    string,
    string,
    string,
    string,
  ];
  return {
    heading,
    label,
    links: [
      { href: "https://ai-tech.example.org", name: here, line: hereLine, current: true },
      { href: "https://sea.example.org", name: sea, line: seaLine },
    ],
    all: { href: "https://breakerdelta.com", label: all },
  };
}

const landingTools = (lang: "en" | "zh" | "ja", label: string, toDark: string, toLight: string) => (
  <>
    <LanguageMenu
      label={label}
      links={[
        { href: "/", lang: "en", name: "English", current: lang === "en" },
        { href: "/zh/", lang: "zh", name: "中文", current: lang === "zh" },
        { href: "/ja/", lang: "ja", name: "日本語", current: lang === "ja" },
      ]}
    />
    <ThemeSwitch toDark={toDark} toLight={toLight} />
  </>
);

const TOOLS = (
  <>
    <LanguageMenu
      label="Language: English"
      links={[
        { href: "/", lang: "en", name: "English", current: true },
        { href: "/zh/", lang: "zh", name: "中文", current: false },
        { href: "/ja/", lang: "ja", name: "日本語", current: false },
      ]}
    />
    <ThemeSwitch toDark="Switch to dark mode" toLight="Switch to light mode" />
  </>
);

export default states(Masthead, {
  default: { ...en, links: nav(EN) },
  current: { ...en, links: nav(EN, 3) },
  tagline: {
    ...en,
    links: nav(EN),
    heading: true,
    tagline: "News that independent sources agree on, checked again later in public.",
  },
  open: { ...en, links: nav(EN), open: true },
  tools: {
    ...en,
    links: nav(EN),
    tools: TOOLS,
  },
  long: {
    ...en,
    sectionsLabel: "All the sections of this paper",
    links: nav(
      [
        "The front page of this edition",
        "Every change since the last run",
        "All the echoes we read",
        "The track record of our calls",
        "Every source we scan",
        "About this paper and how it works",
      ],
      5,
    ),
    open: true,
  },
  name: {
    ...en,
    name: "The Breaker Delta Harbour Gazette and Evening Tide Chronicle",
    links: nav(EN),
  },
  zh: {
    home: "/zh/",
    name: "Breaker Delta",
    navLabel: "主导航",
    sectionsLabel: "栏目",
    localName: { text: "浪尖" },
    links: nav(ZH),
  },
  ja: {
    home: "/ja/",
    name: "Breaker Delta",
    navLabel: "メイン",
    sectionsLabel: "セクション",
    localName: { text: "波頭", reading: "なみがしら" },
    links: nav(JA),
  },
  compact: {
    ...en,
    navLabel: "Sections",
    links: landing(LANDING),
    compact: true,
    tools: landingTools("en", "Language: English", "Switch to dark mode", "Switch to light mode"),
  },
  compactOpen: {
    ...en,
    navLabel: "Sections",
    links: landing(LANDING),
    compact: true,
    open: true,
    tools: landingTools("en", "Language: English", "Switch to dark mode", "Switch to light mode"),
  },
  compactZh: {
    home: "/zh/",
    name: "Breaker Delta",
    navLabel: "栏目",
    sectionsLabel: "栏目",
    localName: { text: "浪尖" },
    links: landing(["版面", "原理", "战绩", "自己架一台"]),
    compact: true,
    tools: landingTools("zh", "语言：中文", "切换到深色模式", "切换到浅色模式"),
  },
  compactJa: {
    home: "/ja/",
    name: "Breaker Delta",
    navLabel: "セクション",
    sectionsLabel: "セクション",
    localName: { text: "波頭", reading: "なみがしら" },
    links: landing(["版", "しくみ", "的中記録", "自分で動かす"]),
    compact: true,
    tools: landingTools(
      "ja",
      "言語：日本語",
      "ダークモードに切り替える",
      "ライトモードに切り替える",
    ),
  },
  bar: { ...en, links: nav(EN), bar: true, action: { href: "#subscribe", label: "Subscribe" } },
  barNoLinks: { ...en, links: [], bar: true, tools: TOOLS },
  barTagline: {
    ...en,
    links: nav(EN),
    bar: true,
    heading: true,
    tagline: "News that independent sources agree on, checked again later in public.",
    action: { href: "#subscribe", label: "Subscribe" },
  },
  barEdition: {
    ...en,
    links: nav(EN.slice(0, 4)),
    bar: true,
    heading: true,
    edition: {
      tag: "14:00 edition",
      date: "Thursday, Nov 19",
      dateTime: "2026-11-19",
      line: ", 16 waves up, 5 new today",
    },
    tools: TOOLS,
    action: { href: "#subscribe", label: "Subscribe" },
  },
  barEditionNone: {
    ...en,
    links: nav(EN.slice(0, 4)),
    bar: true,
    edition: {
      date: "Thursday, Nov 19",
      dateTime: "2026-11-19",
      line: ", No waves yet, first scan at 16:00",
    },
    tools: TOOLS,
  },
  barEditionZh: {
    home: "/zh/",
    name: "Breaker Delta",
    navLabel: "主导航",
    sectionsLabel: "栏目",
    localName: { text: "浪尖" },
    links: nav(ZH.slice(0, 4)),
    bar: true,
    edition: {
      tag: "14:00 版",
      date: "11月19日 星期四",
      dateTime: "2026-11-19",
      line: "，16 个浪，今天新成 5 个",
    },
    tools: TOOLS,
    action: { href: "#subscribe", label: "订阅" },
  },
  barLong: {
    ...en,
    links: nav(
      [
        "Front page of this hour",
        "Everything that changed",
        "Echoes from every source",
        "Our track record so far",
        "Sources we read",
        "About this site",
      ],
      3,
    ),
    bar: true,
    action: { href: "#subscribe", label: "Subscribe to the daily letter" },
  },
  barZh: {
    home: "/zh/",
    name: "Breaker Delta",
    navLabel: "主导航",
    sectionsLabel: "栏目",
    localName: { text: "浪尖" },
    links: nav(ZH),
    bar: true,
    action: { href: "#subscribe", label: "订阅" },
  },
  barJa: {
    home: "/ja/",
    name: "Breaker Delta",
    navLabel: "メイン",
    sectionsLabel: "セクション",
    localName: { text: "波頭", reading: "なみがしら" },
    links: nav(JA),
    bar: true,
    action: { href: "#subscribe", label: "購読する" },
  },
  barBeats: {
    ...en,
    links: nav(EN),
    bar: true,
    beats: beatMenu("en"),
    action: { href: "#subscribe", label: "Subscribe" },
  },
  beats: { ...en, links: nav(EN), beats: beatMenu("en") },
  beatsOpen: { ...en, links: nav(EN), beats: { ...beatMenu("en"), open: true } },
  beatsLong: {
    ...en,
    links: nav(EN),
    beats: {
      ...beatMenu("en"),
      links: [
        ...beatMenu("en").links,
        {
          href: "https://long.example.org",
          name: "Climate, energy and the industries in between",
          line: "Grid storage, carbon markets, heat pumps, and every policy that moves them, in one radar.",
        },
      ],
      open: true,
    },
  },
  beatsNoneHere: {
    ...en,
    links: nav(EN),
    beats: {
      ...beatMenu("en"),
      label: "Beats",
      links: beatMenu("en").links.filter((b) => b.current !== true),
      open: true,
    },
  },
  beatsZh: {
    home: "/zh/",
    name: "Breaker Delta",
    navLabel: "主导航",
    sectionsLabel: "栏目",
    localName: { text: "浪尖" },
    links: nav(ZH),
    beats: { ...beatMenu("zh"), open: true },
  },
  beatsJa: {
    home: "/ja/",
    name: "Breaker Delta",
    navLabel: "メイン",
    sectionsLabel: "セクション",
    localName: { text: "波頭", reading: "なみがしら" },
    links: nav(JA),
    beats: { ...beatMenu("ja"), open: true },
  },
});
