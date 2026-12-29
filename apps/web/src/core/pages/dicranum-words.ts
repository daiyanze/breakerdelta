import type { Language } from "@bd/contracts";
import type { DataDeskWords } from "@bd/ui/patterns";
import { STRINGS, type StringKey } from "../strings/index.ts";

const LOCALE: Readonly<Record<string, string>> = { zh: "zh-Hans" };

const WORDS = [
  "rows",
  "page",
  "empty",
  "none",
  "first",
  "previous",
  "next",
  "last",
  "size",
  "all",
  "from",
  "to",
  "anyDate",
  "search",
  "noMatch",
  "clear",
  "clearAll",
  "remove",
  "previousMonth",
  "nextMonth",
  "previousYear",
  "nextYear",
  "numbers",
  "nothing",
] as const;

export function dicranumWords(lang: Language): DataDeskWords {
  const raw = STRINGS[lang];
  const words = Object.fromEntries(
    WORDS.map((w) => [w, raw[`data.words.${w}` satisfies StringKey]]),
  ) as Record<(typeof WORDS)[number], string>;
  return { ...words, locale: LOCALE[lang] ?? lang, total: raw["data.total"] };
}
