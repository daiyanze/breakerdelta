import type { Language } from "@bd/contracts";
import { en, type StringKey, type Table } from "./en.ts";
import { ja } from "./ja.ts";
import { zh } from "./zh.ts";
import { zhHant } from "./zh-hant.gen.ts";

export type { StringKey, Table } from "./en.ts";

export const STRINGS: { readonly [L in Language]: Table } = { en, zh, "zh-Hant": zhHant, ja };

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

type Names<S extends string> = S extends `${string}{${infer N}}${infer Rest}`
  ? N | Names<Rest>
  : never;

type Values<K extends StringKey> = [Names<(typeof en)[K]>] extends [never]
  ? []
  : [values: { readonly [N in Names<(typeof en)[K]>]: string | number }];

export function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? "");
}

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
