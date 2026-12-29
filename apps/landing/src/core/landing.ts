import type { Language } from "@bd/contracts";
import {
  locate,
  ROBOTS_PATH,
  SITEMAP_PATH,
  serveRobots,
  serveSitemap,
  withBaseline,
} from "@bd/static-site";
import { renderDocument } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import { type Beat, liveBeats } from "./beats.ts";
import {
  AGENT_LINK_HEADER,
  AI_CATALOG_PATH,
  LLMS_PATH,
  serveAiCatalog,
  serveLlms,
} from "./files.ts";
import type { Background, BoardReader } from "./live.ts";
import { notFoundPage } from "./pages/not-found.tsx";
import { beatRedirect, redirectTo } from "./redirects.ts";
import { type LiveBeat, match } from "./routes.ts";
import { SIGNUP_PATH, type SignupResult, type Subscribe, signup } from "./subscribe.ts";

export interface Landing {
  fetch(request: Request, background?: Background): Promise<Response>;
}

export interface LandingOptions {
  beats: readonly Beat[];
  boards?: BoardReader;
  subscribe?: Subscribe;
  now?: () => number;
}

const text = (body: string, status: number) =>
  new Response(body, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

export function createLanding(options: LandingOptions): Landing {
  const all = liveBeats(options.beats);
  const live = all[0];
  if (live === undefined) throw new Error("createLanding: no live beat (parseBeats the list)");
  const read = options.boards;
  const boards = (later: Background | undefined): Promise<LiveBeat[]> =>
    Promise.all(
      all.map(async (beat) => ({
        beat,
        board: read === undefined ? null : await read(beat, later),
      })),
    );
  const site: Site = {
    beat: live,
    beats: options.beats,
    now: options.now ?? (() => Date.now()),
    ...(options.subscribe === undefined ? {} : { subscribe: options.subscribe }),
  };
  return {
    async fetch(request, background) {
      const res = withBaseline(
        await answer(request, site, () => boards(background)),
        AGENT_LINK_HEADER,
      );
      return request.method === "HEAD" ? new Response(null, res) : res;
    },
  };
}

interface Site {
  beat: Beat;
  beats: readonly Beat[];
  now: () => number;
  subscribe?: Subscribe;
}

async function answer(
  request: Request,
  site: Site,
  boards: () => Promise<LiveBeat[]>,
): Promise<Response> {
  const { beat } = site;
  const url = new URL(request.url);
  if (url.pathname === "/health") return Response.json({ ok: true });
  const moved = beatRedirect(url, beat.origin);
  if (moved !== null) return redirectTo(moved, request.method);
  const posted = locate(url.pathname);
  if (request.method === "POST" && posted.kind === "page" && posted.path === SIGNUP_PATH) {
    const result = await signup(request, posted.lang, site.beats, site.subscribe);
    if (result instanceof Response) return noStore(result);
    return noStore(page(url, posted.lang, site, await boards(), result, result.status));
  }
  if (request.method !== "GET" && request.method !== "HEAD")
    return text("method not allowed\n", 405);
  if (url.pathname === SITEMAP_PATH) return serveSitemap(url, ["/"]);
  if (url.pathname === ROBOTS_PATH) return serveRobots(url);
  if (url.pathname === LLMS_PATH) return serveLlms(url, site.beats);
  if (url.pathname === AI_CATALOG_PATH) return serveAiCatalog(url, site.beats);
  const at = locate(url.pathname);
  if (at.kind === "redirect") {
    return new Response(null, { status: 301, headers: { location: at.location + url.search } });
  }
  if (match(at.path) === null) return html(notFoundPage(at.lang, beat), 404);
  return page(url, at.lang, site, await boards(), undefined, 200, at.path);
}

const html = (document: JSX.Element, status: number) =>
  new Response(renderDocument(document), {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" },
  });

function page(
  url: URL,
  lang: Language,
  site: Site,
  live: LiveBeat[],
  result: SignupResult | undefined,
  status: number,
  path = "/",
): Response {
  const route = match(path);
  if (route === null) return html(notFoundPage(lang, site.beat), 404);
  return html(
    route.handle({
      lang,
      origin: url.origin,
      beat: site.beat,
      live,
      beats: site.beats,
      now: site.now(),
      ...(result === undefined ? {} : { result }),
    }),
    status,
  );
}

function noStore(res: Response): Response {
  const headers = new Headers(res.headers);
  headers.set("x-robots-tag", "noindex");
  headers.set("cache-control", "private, no-store");
  return new Response(res.body, { status: res.status, headers });
}
