import type { Language, ReadQueries } from "@bd/contracts";
import { renderDocument } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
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
import { DATA_PATH, SOURCES_ID, SOURCES_PATH } from "./pages/sources.tsx";
import { PRIVACY_PATH, privacyPage, TERMS_PATH, termsPage } from "./pages/text.tsx";
import { topicPage } from "./pages/topic.tsx";

export interface RouteContext {
  request: Request;
  url: URL;
  params: Readonly<Record<string, string | undefined>>;
  lang: Language;
  queries: ReadQueries;
  cards: boolean;
  fixtures: boolean;
  answer?: FooterAnswer;
}

export type RouteResult =
  | Response
  | { document: JSX.Element; status?: number; headers?: Readonly<Record<string, string>> };

export interface Route {
  pattern: URLPattern;
  handle(ctx: RouteContext): Promise<RouteResult>;
}

export const REMOVED_PATHS = ["/changes", "/echoes", "/record", "/waves", "/tide"] as const;

async function removed(ctx: RouteContext): Promise<RouteResult> {
  const meta = await ctx.queries.siteMeta();
  return new Response(null, { status: 302, headers: { location: pathIn("/", ctx.lang, meta) } });
}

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
  { pattern: new URLPattern({ pathname: `${SOURCES_PATH}/:group` }), handle: sourcesMoved },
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
