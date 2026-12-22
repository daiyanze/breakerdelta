/** The first sentence of a text, for a page that shows one line of it. */
import type { Language } from "@bd/contracts";

/**
 * A "sentence" shorter than this is an abbreviation the segmenter stopped at
 * ("U.S. ") or an exclamation: the next one is taken with it. Characters.
 */
const LEAST: Readonly<Record<Language, number>> = { en: 24, zh: 8, "zh-Hant": 8, ja: 8 };

/** `text` up to the end of its first sentence, by the language's own rules; all of it when it has one. */
export function firstSentence(text: string, lang: Language): string {
  let out = "";
  for (const { segment } of new Intl.Segmenter(lang, { granularity: "sentence" }).segment(text)) {
    out += segment;
    if (out.trim().length >= LEAST[lang]) break;
  }
  return out.trim();
}
