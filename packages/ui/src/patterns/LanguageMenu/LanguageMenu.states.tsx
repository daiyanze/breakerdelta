/** @jsxImportSource dicranum */
import { states } from "../../runtime/index.ts";
import { type LanguageLink, LanguageMenu } from "./LanguageMenu.tsx";

const NAMES = [
  { href: "/", lang: "en", name: "English" },
  { href: "/zh/", lang: "zh", name: "中文" },
  { href: "/ja/", lang: "ja", name: "日本語" },
];

const links = (current: string, names = NAMES): LanguageLink[] =>
  names.map((l) => ({ ...l, current: l.lang === current }));

export default states(LanguageMenu, {
  default: { label: "Language: English", links: links("en") },
  open: { label: "Language: English", links: links("en"), open: true },
  long: {
    label: "Choose the language this page is shown in: English (United Kingdom)",
    links: links("en", [
      { href: "/", lang: "en", name: "English (United Kingdom)" },
      { href: "/zh/", lang: "zh", name: "中文（中华人民共和国）" },
      { href: "/ja/", lang: "ja", name: "日本語（日本国）" },
    ]),
    open: true,
  },
  zh: { label: "语言：中文", links: links("zh") },
  ja: { label: "言語：日本語", links: links("ja") },
});
