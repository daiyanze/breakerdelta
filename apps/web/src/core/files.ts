import { LANGUAGE_TAGS, type Language, type ReadQueries, type SiteMeta } from "@bd/contracts";
import { API_PREFIX } from "./api.ts";
import { pathIn } from "./languages.ts";
import { MCP_PATH, SERVER_CARD_PATH } from "./mcp.ts";
import { OPENAPI_PATH, OPENAPI_TYPE, serveOpenApi } from "./openapi.ts";
import { ABOUT_PATH } from "./pages/about.tsx";
import { ARCHIVE_PATH } from "./pages/archive-path.ts";
import { headline } from "./pages/front.tsx";
import { REPORTS_PATH } from "./pages/reports-path.ts";
import { SEARCH_PATH } from "./pages/search.tsx";
import { DATA_PATH } from "./pages/sources.tsx";
import { topicPath } from "./pages/topic.tsx";
import { translator } from "./strings/index.ts";

export const FEED_PATH = "/feed.xml";
export const SITEMAP_PATH = "/sitemap.xml";
export const ROBOTS_PATH = "/robots.txt";
export const LLMS_PATH = "/llms.txt";
export const AI_CATALOG_PATH = "/.well-known/ai-catalog.json";

const ROOT_FILES: ReadonlySet<string> = new Set([
  FEED_PATH,
  SITEMAP_PATH,
  ROBOTS_PATH,
  LLMS_PATH,
  OPENAPI_PATH,
  AI_CATALOG_PATH,
]);

export const isRootFile = (path: string) => ROOT_FILES.has(path);

export const AGENT_LINKS: readonly { rel: string; href: string; type: string; title?: string }[] = [
  { rel: "alternate", href: LLMS_PATH, type: "text/markdown", title: "llms.txt" },
  { rel: "service-desc", href: OPENAPI_PATH, type: OPENAPI_TYPE },
  { rel: "ai-catalog", href: AI_CATALOG_PATH, type: "application/ai-catalog+json" },
];

export const AGENT_LINK_HEADER = AGENT_LINKS.map(
  (l) => `<${l.href}>; rel="${l.rel}"; type="${l.type}"`,
).join(", ");

export const FEED_ENTRIES = 100;

const SECTIONS = ["/", REPORTS_PATH, DATA_PATH];

export function xml(text: string): string {
  return text
    .replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

const text = (body: string, type: string) =>
  new Response(body, { headers: { "content-type": `${type}; charset=utf-8` } });

function inLanguage(texts: readonly { lang: Language; text: string }[], lang: Language): string {
  return (texts.find((t) => t.lang === lang) ?? texts[0])?.text ?? "";
}

export async function serveFeed(
  url: URL,
  lang: Language,
  queries: ReadQueries,
  meta: SiteMeta,
): Promise<Response> {
  const t = translator(lang);
  const origin = url.origin;
  const { waves: changes } = await queries.wavesFormed({ limit: FEED_ENTRIES });
  const updated = changes.reduce<string | null>(
    (latest, c) => (latest === null || Date.parse(c.at) > Date.parse(latest) ? c.at : latest),
    meta.lastRunAt,
  );
  const entries = changes.map((change) => {
    const page = origin + pathIn(topicPath(change.topic.slug), lang, meta);
    return [
      "  <entry>",
      `    <id>${xml(`${origin}${topicPath(change.topic.slug)}#formed-${change.id}`)}</id>`,
      `    <title>${xml(headline(change.topic, lang).text)}</title>`,
      `    <link rel="alternate" type="text/html" href="${xml(page)}"/>`,
      `    <published>${xml(change.at)}</published>`,
      `    <updated>${xml(change.at)}</updated>`,
      `    <summary>${xml(inLanguage(change.detail, lang))}</summary>`,
      "  </entry>",
    ].join("\n");
  });
  const self = origin + pathIn(FEED_PATH, lang, meta);
  const body = [
    '<?xml version="1.0" encoding="utf-8"?>',
    `<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${LANGUAGE_TAGS[lang]}">`,
    `  <id>${xml(self)}</id>`,
    `  <title>${xml(`${meta.siteName}: ${t("changes.filter.wave_formed")}`)}</title>`,
    `  <updated>${xml(updated ?? "1970-01-01T00:00:00Z")}</updated>`,
    `  <author><name>${xml(meta.siteName)}</name></author>`,
    `  <link rel="self" type="application/atom+xml" href="${xml(self)}"/>`,
    `  <link rel="alternate" type="text/html" href="${xml(origin + pathIn("/", lang, meta))}"/>`,
    ...entries,
    "</feed>",
    "",
  ].join("\n");
  return text(body, "application/atom+xml");
}

async function sitemapPages(queries: ReadQueries): Promise<string[]> {
  const edition = await queries.edition();
  return [...SECTIONS, ...(edition?.ranking ?? []).map((row) => topicPath(row.slug))];
}

export async function serveSitemap(
  url: URL,
  queries: ReadQueries,
  meta: SiteMeta,
): Promise<Response> {
  const origin = url.origin;
  const urls: string[] = [];
  for (const page of await sitemapPages(queries)) {
    const alternates = meta.languages.map(
      (lang) =>
        `    <xhtml:link rel="alternate" hreflang="${LANGUAGE_TAGS[lang]}" href="${xml(origin + pathIn(page, lang, meta))}"/>`,
    );
    for (const lang of meta.languages) {
      urls.push(
        [
          "  <url>",
          `    <loc>${xml(origin + pathIn(page, lang, meta))}</loc>`,
          ...(meta.languages.length > 1 ? alternates : []),
          "  </url>",
        ].join("\n"),
      );
    }
  }
  const body = [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    "</urlset>",
    "",
  ].join("\n");
  return text(body, "application/xml");
}

export function serveRobots(url: URL, meta: SiteMeta): Response {
  const lines = [
    "User-agent: *",
    "Allow: /",
    ...meta.languages.map((lang) => `Disallow: ${pathIn(SEARCH_PATH, lang, meta)}`),
    "",
    `Sitemap: ${url.origin}${SITEMAP_PATH}`,
    "",
  ];
  return text(lines.join("\n"), "text/plain");
}

export function serveLlms(url: URL, meta: SiteMeta): Response {
  const at = (path: string) => url.origin + path;
  const other = meta.languages.find((l) => l !== meta.defaultLanguage) ?? meta.defaultLanguage;
  const body = [
    `# ${meta.siteName}`,
    "",
    "> Collects echoes (items) from many sources, groups them into topics, and flags a topic as a wave when enough independent sources agree. Wave detection, height and rank are computed by code; summaries cite sources by their own items.",
    "",
    `Runs every ${meta.runIntervalMinutes} minutes. Languages: ${meta.languages.join(", ")}. Pages in a language other than ${meta.defaultLanguage} have the language as a path prefix, for example ${pathIn("/", other, meta)}. Every page is plain HTML from the server; no script is needed to read it.`,
    "",
    "## Pages",
    "",
    `- [Front page](${at("/")}): the tallest waves up now`,
    `- [Reports](${at(REPORTS_PATH)}): the daily, weekly and monthly reports, the tallest waves of each period`,
    `- [Data](${at(DATA_PATH)}): the last two months' waves as a table with charts, and the source groups; outlets in one group count as one source`,
    `- [Archive](${at(ARCHIVE_PATH)}): earlier days' editions`,
    `- [About](${at(ABOUT_PATH)}): what the site is and how a wave is decided`,
    `- Topic pages: ${at("/topic/<slug>")}, one topic with its echoes, summary and history`,
    "",
    "## API",
    "",
    `- [OpenAPI](${at(OPENAPI_PATH)}): the read API's contract, JSON, no key; ${meta.apiRateLimit} requests a minute per client`,
    `- [Board](${at(`${API_PREFIX}/board`)}): the current edition as JSON`,
    `- Topic: ${at(`${API_PREFIX}/topics/<slug>`)}, one topic as JSON, summaries in every language`,
    "",
    "## MCP",
    "",
    `- MCP server: ${at(MCP_PATH)}, Streamable HTTP, read-only, no key. Tools: get_board, get_topic, search`,
    `- [Server card](${at(SERVER_CARD_PATH)}): what a client needs before it connects`,
    "",
    "## Feeds",
    "",
    `- [Atom feed](${at(FEED_PATH)}): waves formed, newest first`,
    `- [Sitemap](${at(SITEMAP_PATH)}): every page in every language`,
    `- [AI Catalog](${at(AI_CATALOG_PATH)}): these files, for agents`,
    ...(meta.docsUrl === ""
      ? []
      : [
          "",
          "## Docs",
          "",
          `- [Docs](${meta.docsUrl}): reading the site, the API, running your own`,
        ]),
    "",
  ].join("\n");
  return text(body, "text/markdown");
}

export function serveAiCatalog(url: URL, meta: SiteMeta): Response {
  const id = (name: string) => `urn:air:${url.hostname}:${name}`;
  const at = (path: string) => url.origin + path;
  const catalog = {
    specVersion: "1.0",
    host: {
      displayName: meta.siteName,
      ...(meta.docsUrl === "" ? {} : { documentationUrl: meta.docsUrl }),
    },
    entries: [
      {
        identifier: id("mcp:news"),
        displayName: `${meta.siteName} MCP server`,
        type: "application/mcp-server-card+json",
        url: at(SERVER_CARD_PATH),
        description: "Read-only tools: the board, one topic, search. No key.",
      },
      {
        identifier: id("api:read"),
        displayName: `${meta.siteName} read API`,
        type: OPENAPI_TYPE,
        url: at(OPENAPI_PATH),
        description: "The board and every topic as JSON. Read-only, no key.",
      },
      {
        identifier: id("docs:llms"),
        displayName: "llms.txt",
        type: "text/markdown",
        url: at(LLMS_PATH),
        description: "What the site is and where its parts are.",
      },
      {
        identifier: id("feed:waves"),
        displayName: "Waves formed",
        type: "application/atom+xml",
        url: at(FEED_PATH),
        description: "An Atom feed of new waves, newest first.",
      },
    ],
  };
  return text(`${JSON.stringify(catalog, null, 2)}\n`, "application/ai-catalog+json");
}

export function serveFile(
  url: URL,
  path: string,
  lang: Language,
  prefixed: boolean,
  queries: ReadQueries,
  meta: SiteMeta,
): Promise<Response> | null {
  if (path === FEED_PATH) return serveFeed(url, lang, queries, meta);
  if (prefixed) return null;
  if (path === SITEMAP_PATH) return serveSitemap(url, queries, meta);
  if (path === ROBOTS_PATH) return Promise.resolve(serveRobots(url, meta));
  if (path === LLMS_PATH) return Promise.resolve(serveLlms(url, meta));
  if (path === OPENAPI_PATH) return Promise.resolve(serveOpenApi(url, meta));
  if (path === AI_CATALOG_PATH) return Promise.resolve(serveAiCatalog(url, meta));
  return null;
}
