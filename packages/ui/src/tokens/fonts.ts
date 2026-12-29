import { CJK_FONT_FILES } from "./cjk-fonts.gen.ts";
import { FAMILIES } from "./tokens.gen.ts";

export { CJK_FONT_FILES };

export interface FontFile {
  file: string;
  family: "Fraunces" | "Instrument Sans";
  style: "normal" | "italic";
  weight: string;
  unicodeRange: string;
  preload: boolean;
}

const LATIN =
  "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, " +
  "U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
const LATIN_EXT =
  "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, " +
  "U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, " +
  "U+2C60-2C7F, U+A720-A7FF";

export const FONT_FILES: readonly FontFile[] = [
  {
    file: "fraunces-latin.woff2",
    family: "Fraunces",
    style: "normal",
    weight: "400 900",
    unicodeRange: LATIN,
    preload: true,
  },
  {
    file: "fraunces-latin-ext.woff2",
    family: "Fraunces",
    style: "normal",
    weight: "400 900",
    unicodeRange: LATIN_EXT,
    preload: false,
  },
  {
    file: "fraunces-italic-latin.woff2",
    family: "Fraunces",
    style: "italic",
    weight: "400 900",
    unicodeRange: LATIN,
    preload: true,
  },
  {
    file: "fraunces-italic-latin-ext.woff2",
    family: "Fraunces",
    style: "italic",
    weight: "400 900",
    unicodeRange: LATIN_EXT,
    preload: false,
  },
  {
    file: "instrument-sans-latin.woff2",
    family: "Instrument Sans",
    style: "normal",
    weight: "400 700",
    unicodeRange: LATIN,
    preload: true,
  },
  {
    file: "instrument-sans-latin-ext.woff2",
    family: "Instrument Sans",
    style: "normal",
    weight: "400 700",
    unicodeRange: LATIN_EXT,
    preload: false,
  },
];

export function fontFaceCss(base: string): string {
  return FONT_FILES.map(
    (f) =>
      `@font-face{font-family:"${f.family}";font-style:${f.style};font-weight:${f.weight};` +
      `font-display:optional;src:url(${base}/${f.file}) format("woff2");unicode-range:${f.unicodeRange}}`,
  ).join("\n");
}

export const CJK_LANGUAGES = ["zh", "zh-Hant", "ja"] as const;
export type CjkLanguage = (typeof CJK_LANGUAGES)[number];

export const HTML_LANG: Readonly<Record<string, string>> = { zh: "zh-Hans" };

export function isCjk(lang: string): lang is CjkLanguage {
  return (CJK_LANGUAGES as readonly string[]).includes(lang);
}

export function preloadedFonts(lang: string): readonly FontFile[] {
  return FONT_FILES.filter((f) => f.preload && !(isCjk(lang) && f.style === "italic"));
}

export interface CjkFontFile {
  file: string;
  family: "Noto Serif SC" | "Noto Serif TC" | "Noto Serif JP";
  lang: CjkLanguage;
  weight: string;
  unicodeRange: string;
}

const CJK: { readonly [L in CjkLanguage]: { display: string; body: string } } = {
  zh: {
    display: '"Noto Serif SC"',
    body: '"PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei"',
  },
  "zh-Hant": {
    display: '"Noto Serif TC"',
    body: '"PingFang TC", "Noto Sans CJK TC", "Source Han Sans TC", "Microsoft JhengHei"',
  },
  ja: {
    display: '"Noto Serif JP"',
    body: '"Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", "Source Han Sans JP", "Yu Gothic", Meiryo',
  },
};

export function cjkFamilies(lang: CjkLanguage): { display: string; body: string } {
  const second = (stack: string, families: string) =>
    stack.replace(/^("[^"]+"), /, `$1, ${families}, `);
  return {
    display: second(FAMILIES.display, CJK[lang].display),
    body: second(FAMILIES.body, CJK[lang].body),
  };
}

export function cjkFontFaceCss(base: string, lang: CjkLanguage): string {
  return CJK_FONT_FILES.filter((f) => f.lang === lang)
    .map(
      (f) =>
        `@font-face{font-family:"${f.family}";font-style:normal;font-weight:${f.weight};` +
        `font-display:optional;src:url(${base}/${f.file}) format("woff2");unicode-range:${f.unicodeRange}}`,
    )
    .join("\n");
}
