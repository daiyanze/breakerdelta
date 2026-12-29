import { LANGUAGE_TAGS, LanguageSchema } from "@bd/contracts";

export const BEAT_SECTIONS: readonly string[] = [
  "topic",
  "edition",
  "section",
  "record",
  "search",
  "sources",
  "data",
  "echoes",
  "reports",
  "waves",
  "tide",
  "changes",
  "about",
  "privacy",
  "terms",
  "api",
  "og",
  "subscribe",
  "unsubscribe",
  "subscription",
  "confirm",
  "admin",
  "feed.xml",
  "openapi.json",
  "mcp",
  "track-record",
  "rising",
  "archive",
  "categories",
  "category",
  "level",
  "landing",
  "submit",
  "atom.xml",
  "data",
];

export const BEAT_SECTION_PREFIXES: readonly string[] = ["source-"];

const PREFIXES = [
  ...new Set([
    ...LanguageSchema.options.map((l) => LANGUAGE_TAGS[l].toLowerCase()),
    ...LanguageSchema.options,
  ]),
];

const SECTION = new RegExp(`^/(?:(?:${PREFIXES.join("|")})/)?([^/]+)(?:/|$)`);

export function beatRedirect(url: URL, beatOrigin: string): string | null {
  const section = SECTION.exec(url.pathname)?.[1];
  if (section === undefined) return null;
  const known =
    BEAT_SECTIONS.includes(section) ||
    BEAT_SECTION_PREFIXES.some((p) => section.startsWith(p) && section.length > p.length);
  if (!known) return null;
  return beatOrigin + url.pathname + url.search;
}

export function redirectTo(location: string, method: string): Response {
  const status = method === "GET" || method === "HEAD" ? 301 : 308;
  return new Response(null, { status, headers: { location } });
}
