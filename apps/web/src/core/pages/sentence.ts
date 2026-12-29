import type { Language } from "@bd/contracts";

const LEAST: Readonly<Record<Language, number>> = { en: 24, zh: 8, "zh-Hant": 8, ja: 8 };

export function firstSentence(text: string, lang: Language): string {
  let out = "";
  for (const { segment } of new Intl.Segmenter(lang, { granularity: "sentence" }).segment(text)) {
    out += segment;
    if (out.trim().length >= LEAST[lang]) break;
  }
  return out.trim();
}
