/**
 * The site's routes (ADR 0020, section 1): a table of `URLPattern`s. A route
 * reads through the read contracts and returns a document or a `Response`;
 * `respond` turns a document into HTML with `renderDocument`, the one place
 * HTML text is made.
 */
import type { Language, ReadQueries } from "@bd/contracts";
import { renderDocument } from "@bd/ui/runtime";
import type { JSX } from "dicra/jsx-runtime";
import { pathIn } from "./languages.ts";
import { ABOUT_PATH, aboutPage } from "./pages/about.tsx";
import { ARCHIVE_PATH, archivePage } from "./pages/archive.tsx";
import { dataPage } from "./pages/data.tsx";
import type { FooterAnswer } from "./pages/footer.tsx";
import { frontPage } from "./pages/front.tsx";
import { editionPath } from "./pages/newsstand.tsx";
import { REPORTS_PATH, reportPage, reportsPage } from "./pages/reports.tsx";
import { SEARCH_PATH, searchPage } from "./pages/search.tsx";
import { SECTION_PATTERN, sectionPage } from "./pages/section.tsx";
import { DATA_PATH, SOURCES_ID, SOURCES_PATH, sourcePage } from "./pages/sources.tsx";
import { PRIVACY_PATH, privacyPage, TERMS_PATH, termsPage } from "./pages/text.tsx";
import { topicPage } from "./pages/topic.tsx";

export interface RouteContext {
  request: Request;
  url: URL;
  params: Readonly<Record<string, string | undefined>>;
  lang: Language;
  queries: ReadQueries;
  /** Whether the site has share cards (#129): false where there is no pipeline to ask. */
  cards: boolean;
  /** The query layer is the fixtures' (`select.ts`, ADR 0021): only then does the front page say so. */
  fixtures: boolean;
  /** The subscribe form's answer, on the page that answers its post (#81); none on any other. */
  answer?: FooterAnswer;
}

/** A document with its status and headers (a 404 page, cache tags), or any other Response. */
export type RouteResult =
  | Response
  | { document: JSX.Element; status?: number; headers?: Readonly<Record<string, string>> };

export interface Route {
  pattern: URLPattern;
  handle(ctx: RouteContext): Promise<RouteResult>;
}

/**
 * The pages taken off the site in 2026-12 (Changes, Echoes, the track
 * record; the ranking and the tide table, owner 2026-12-28): their data
 * and API stay, and their addresses go to the front page with a temporary
 * redirect, so they can come back.
 */
export const REMOVED_PATHS = ["/changes", "/echoes", "/record", "/waves", "/tide"] as const;

async function removed(ctx: RouteContext): Promise<RouteResult> {
  const meta = await ctx.queries.siteMeta();
  return new Response(null, { status: 302, headers: { location: pathIn("/", ctx.lang, meta) } });
}

/** The sources' own page is part of the data page (owner, 2026-12-28): its address goes there for good. */
async function sourcesMoved(ctx: RouteContext): Promise<RouteResult> {
  const meta = await ctx.queries.siteMeta();
  const location = `${pathIn(DATA_PATH, ctx.lang, meta)}#${SOURCES_ID}`;
  return new Response(null, { status: 301, headers: { location } });
}

export const ROUTES: readonly Route[] = [
  { pattern: new URLPattern({ pathname: "/" }), handle: frontPage },
  { pattern: new URLPattern({ pathname: editionPath(":slot") }), handle: frontPage },
  { pattern: new URLPattern({ pathname: "/topic/:slug" }), handle: topicPage },
  { pattern: new URLPattern({ pathname: SECTION_PATTERN }), handle: sectionPage },
  { pattern: new URLPattern({ pathname: SEARCH_PATH }), handle: searchPage },
  { pattern: new URLPattern({ pathname: DATA_PATH }), handle: dataPage },
  { pattern: new URLPattern({ pathname: SOURCES_PATH }), handle: sourcesMoved },
  { pattern: new URLPattern({ pathname: `${SOURCES_PATH}/:group` }), handle: sourcePage },
  { pattern: new URLPattern({ pathname: REPORTS_PATH }), handle: reportsPage },
  { pattern: new URLPattern({ pathname: `${REPORTS_PATH}/:kind` }), handle: reportPage },
  { pattern: new URLPattern({ pathname: `${REPORTS_PATH}/:kind/:period` }), handle: reportPage },
  { pattern: new URLPattern({ pathname: ABOUT_PATH }), handle: aboutPage },
  { pattern: new URLPattern({ pathname: PRIVACY_PATH }), handle: privacyPage },
  { pattern: new URLPattern({ pathname: TERMS_PATH }), handle: termsPage },
  { pattern: new URLPattern({ pathname: ARCHIVE_PATH }), handle: archivePage },
  { pattern: new URLPattern({ pathname: `${ARCHIVE_PATH}/:day` }), handle: archivePage },
  ...REMOVED_PATHS.map((pathname) => ({ pattern: new URLPattern({ pathname }), handle: removed })),
];

/** The first route whose pattern matches the request, with its path parameters. */
export function match(
  routes: readonly Route[],
  url: URL,
): { route: Route; params: Readonly<Record<string, string | undefined>> } | null {
  for (const route of routes) {
    const found = route.pattern.exec(url);
    if (found !== null) return { route, params: found.pathname.groups };
  }
  return null;
}

export function respond(result: RouteResult): Response {
  if (result instanceof Response) return result;
  return new Response(renderDocument(result.document), {
    status: result.status ?? 200,
    headers: { "content-type": "text/html; charset=utf-8", ...result.headers },
  });
}
