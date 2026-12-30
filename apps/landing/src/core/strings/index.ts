import type { Language } from "@bd/contracts";
import { en } from "./en.ts";
import { ja } from "./ja.ts";
import { zh } from "./zh.ts";
import { zhHant } from "./zh-hant.gen.ts";

export { LANGUAGE_NAMES, LOCAL_NAMES } from "@bd/static-site";

export type StringKey = keyof typeof en;
export type Table = { readonly [K in StringKey]: string };

export const STRINGS: { readonly [L in Language]: Table } = { en, zh, "zh-Hant": zhHant, ja };

type Names<S extends string> = S extends `${string}{${infer N}}${infer Rest}`
  ? N | Names<Rest>
  : never;

type Values<K extends StringKey> = [Names<(typeof en)[K]>] extends [never]
  ? []
  : [values: { readonly [N in Names<(typeof en)[K]>]: string | number }];

export type Translate = <K extends StringKey>(key: K, ...values: Values<K>) => string;

export function translator(lang: Language): Translate {
  const table = STRINGS[lang];
  return (key, ...[values]) => {
    const text: string = table[key];
    if (values === undefined) return text;
    const filled = values as Readonly<Record<string, string | number>>;
    return text.replace(/\{(\w+)\}/g, (all, name: string) =>
      name in filled ? String(filled[name]) : all,
    );
  };
}
