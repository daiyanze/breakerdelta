/**
 * The first sentence of a text, for an email's list that shows one line of a
 * summary. The site has the same rule (`apps/web/src/core/pages/sentence.ts`);
 * an app core imports no other app, so it is written here too.
 */
import type { Language } from "@bd/contracts";

/** A "sentence" shorter than this is an abbreviation or an exclamation: the next is taken with it. */
const LEAST: Readonly<Record<Language, number>> = { en: 24, zh: 8, "zh-Hant": 8, ja: 8 };

/** `text` up to the end of its first sentence, by the language's own rules. */
export function firstSentence(text: string, lang: Language): string {
  let out = "";
  for (const { segment } of new Intl.Segmenter(lang, { granularity: "sentence" }).segment(text)) {
    out += segment;
    if (out.trim().length >= LEAST[lang]) break;
  }
  return out.trim();
}
