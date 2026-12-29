import type { Language } from "@bd/contracts";
import type { TextSection } from "@bd/ui/patterns";
import { PAGES } from "./content.gen.ts";
import { GROUPS, type Group } from "./groups.ts";

export { GROUPS, type Group };

export interface DocPage {
  lang: Language;
  path: string;
  title: string;
  summary: string;
  updated: string;
  nav?: string;
  group: Group;
  order: number;
  cards?: readonly string[];
  sections: readonly TextSection[];
}

export const DEFAULT_LANGUAGE: Language = "en";

export function findPage(
  lang: Language,
  path: string,
  pages: readonly DocPage[] = PAGES,
): { page: DocPage; translated: boolean } | null {
  const own = pages.find((p) => p.lang === lang && p.path === path);
  if (own !== undefined) return { page: own, translated: true };
  const english = pages.find((p) => p.lang === DEFAULT_LANGUAGE && p.path === path);
  return english === undefined ? null : { page: english, translated: lang === DEFAULT_LANGUAGE };
}

export const pageLabel = (p: DocPage): string => p.nav ?? p.title.replace(/[.。]$/u, "");

export function listedPages(lang: Language, pages: readonly DocPage[] = PAGES): DocPage[] {
  return pages
    .filter((p) => p.lang === DEFAULT_LANGUAGE)
    .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.order - b.order)
    .map((p) => findPage(lang, p.path, pages)?.page ?? p);
}

export function pageGroups(
  lang: Language,
  pages: readonly DocPage[] = PAGES,
): { group: Group; pages: DocPage[] }[] {
  const listed = listedPages(lang, pages);
  return GROUPS.map((group) => ({
    group,
    pages: listed.filter((p) => groupOf(p.path, pages) === group),
  })).filter((g) => g.pages.length > 0);
}

function groupOf(path: string, pages: readonly DocPage[]): Group | undefined {
  return pages.find((p) => p.lang === DEFAULT_LANGUAGE && p.path === path)?.group;
}

export function neighbours(
  lang: Language,
  path: string,
  pages: readonly DocPage[] = PAGES,
): { prev?: DocPage; next?: DocPage } {
  const listed = listedPages(lang, pages);
  const i = listed.findIndex((p) => p.path === path);
  if (i === -1) return {};
  const prev = listed[i - 1];
  const next = listed[i + 1];
  return { ...(prev === undefined ? {} : { prev }), ...(next === undefined ? {} : { next }) };
}

export function allPaths(pages: readonly DocPage[] = PAGES): string[] {
  return pages.filter((p) => p.lang === DEFAULT_LANGUAGE).map((p) => p.path);
}
