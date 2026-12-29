import { LANGUAGE_TAGS, type Language, LanguageSchema, type SiteMeta } from "@bd/contracts";

export type Languages = Pick<SiteMeta, "languages" | "defaultLanguage">;

export type Located =
  | { kind: "page"; lang: Language; path: string; prefixed: boolean }
  | { kind: "redirect"; location: string; permanent?: true };

export const prefixOf = (lang: Language): string => LANGUAGE_TAGS[lang].toLowerCase();

const MOVED: Readonly<Record<string, Language>> = { zh: "zh" };

const PREFIX = new RegExp(
  `^/(${[...LanguageSchema.options.map(prefixOf), ...Object.keys(MOVED)].join("|")})(/.*)?$`,
);

export const hasLanguage = (pathname: string) => PREFIX.test(pathname);

export function locate(pathname: string, site: Languages): Located {
  const m = PREFIX.exec(pathname);
  if (m === null)
    return { kind: "page", lang: site.defaultLanguage, path: pathname, prefixed: false };
  const prefix = m[1] ?? "";
  const lang =
    LanguageSchema.options.find((l) => prefixOf(l) === prefix) ?? (MOVED[prefix] as Language);
  const path = m[2] ?? "/";
  if (prefixOf(lang) !== prefix) {
    return { kind: "redirect", location: `/${prefixOf(lang)}${m[2] ?? "/"}`, permanent: true };
  }
  if (lang === site.defaultLanguage || !site.languages.includes(lang)) {
    return { kind: "redirect", location: sitePath(path) };
  }
  return { kind: "page", lang, path, prefixed: true };
}

export function sitePath(path: string): string {
  return `/${path.replace(/^[/\\]+/, "")}`;
}

export function isSitePath(location: string): boolean {
  return /^\/(?![/\\])/.test(location);
}

export function pathIn(path: string, lang: Language, site: Languages): string {
  if (lang === site.defaultLanguage) return path;
  return path === "/" ? `/${prefixOf(lang)}/` : `/${prefixOf(lang)}${path}`;
}

export function alternates(
  path: string,
  origin: string,
  site: Languages,
): { hreflang: string; href: string }[] {
  return [
    ...site.languages.map((lang) => ({
      hreflang: LANGUAGE_TAGS[lang],
      href: origin + pathIn(path, lang, site),
    })),
    { hreflang: "x-default" as const, href: origin + path },
  ];
}

export function preferredLanguage(header: string | null, site: Languages): Language {
  if (header === null) return site.defaultLanguage;
  const ranked = header
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q === undefined ? 1 : Number(q.slice(2));
      return { tag: tag.trim().toLowerCase(), weight: Number.isNaN(weight) ? 0 : weight, index };
    })
    .filter((r) => r.tag !== "" && r.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index);
  for (const { tag } of ranked) {
    if (tag === "*") return site.defaultLanguage;
    const wanted = browserLanguage(tag);
    const found =
      site.languages.find((l) => l === wanted) ??
      (wanted === "zh-Hant" ? site.languages.find((l) => l === "zh") : undefined);
    if (found !== undefined) return found;
  }
  return site.defaultLanguage;
}

const TRADITIONAL_REGIONS = new Set(["tw", "hk", "mo"]);

export function browserLanguage(tag: string): string {
  const [primary = "", ...rest] = tag.split("-");
  if (primary !== "zh") return primary;
  const script = rest.find((p) => p.length === 4);
  if (script !== undefined) return script === "hant" ? "zh-Hant" : "zh";
  return rest.some((p) => TRADITIONAL_REGIONS.has(p)) ? "zh-Hant" : "zh";
}

export function isArrival(request: Request): boolean {
  return request.headers.get("sec-fetch-site") !== "same-origin";
}

export const VARY = "Accept-Language, Sec-Fetch-Site";
