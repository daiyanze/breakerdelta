import { LANGUAGE_TAGS, type Language, LanguageSchema } from "@bd/contracts";
import { DEFAULT_LANGUAGE } from "./content.ts";

export { DEFAULT_LANGUAGE };

export const LANGUAGES: readonly Language[] = LanguageSchema.options;

export type Located =
  | { kind: "page"; lang: Language; path: string }
  | { kind: "redirect"; location: string };

export const prefixOf = (lang: Language): string => LANGUAGE_TAGS[lang].toLowerCase();

const MOVED: Readonly<Record<string, Language>> = { zh: "zh" };

const PREFIX = new RegExp(
  `^/(${[...LANGUAGES.map(prefixOf), ...Object.keys(MOVED)].join("|")})(/.*)?$`,
);

export function locate(pathname: string): Located {
  const m = PREFIX.exec(pathname);
  if (m === null) return { kind: "page", lang: DEFAULT_LANGUAGE, path: pathname };
  const prefix = m[1] ?? "";
  const lang = LANGUAGES.find((l) => prefixOf(l) === prefix) ?? (MOVED[prefix] as Language);
  const path = m[2] ?? "/";
  if (prefixOf(lang) !== prefix)
    return { kind: "redirect", location: pathIn(sitePath(path), lang) };
  if (lang === DEFAULT_LANGUAGE) return { kind: "redirect", location: sitePath(path) };
  if (m[2] === undefined) return { kind: "redirect", location: `/${prefix}/` };
  return { kind: "page", lang, path };
}

export function sitePath(path: string): string {
  return `/${path.replace(/^[/\\]+/, "")}`;
}

export function pathIn(path: string, lang: Language): string {
  if (lang === DEFAULT_LANGUAGE) return path;
  return path === "/" ? `/${prefixOf(lang)}/` : `/${prefixOf(lang)}${path}`;
}

export function alternates(path: string, origin: string): { hreflang: string; href: string }[] {
  return [
    ...LANGUAGES.map((lang) => ({
      hreflang: LANGUAGE_TAGS[lang],
      href: origin + pathIn(path, lang),
    })),
    { hreflang: "x-default" as const, href: origin + path },
  ];
}
