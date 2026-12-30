import type { Language } from "@bd/contracts";

export const LANGUAGE_NAMES: { readonly [L in Language]: string } = {
  en: "English",
  zh: "简体中文",
  "zh-Hant": "繁體中文",
  ja: "日本語",
};

export const LOCAL_NAMES: {
  readonly [L in Language]?: { readonly text: string; readonly reading?: string };
} = {
  zh: { text: "浪尖" },
  "zh-Hant": { text: "浪尖" },
  ja: { text: "波頭", reading: "なみがしら" },
};
