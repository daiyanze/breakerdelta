import {
  PLAUSIBLE_CLOUD_SCRIPT,
  type ReadQueries,
  type SiteMeta,
  UMAMI_CLOUD_SCRIPT,
} from "@bd/contracts";
import type { ShareCards, Subscriptions } from "@bd/ports";
import { THEME_SCRIPT_HASH } from "@bd/ui/runtime";
import { type ApiOptions, createRateLimiter, isApiPath, overLimit, serveApi } from "./api.ts";
import { BOARD_TAG, type PageCache } from "./cache.ts";
import { isCardPath, serveCard } from "./cards.ts";
import { type Connection, type DeskOptions, isDeskPath, serveDesk } from "./desk/serve.ts";
import { AGENT_LINK_HEADER, isRootFile, serveFile } from "./files.ts";
import {
  hasLanguage,
  isArrival,
  isSitePath,
  locate,
  pathIn,
  preferredLanguage,
  VARY,
} from "./languages.ts";
import { MCP_PATH, SERVER_CARD_PATH, serveMcp, serveServerCard } from "./mcp.ts";
import { oldAddress } from "./old-addresses.ts";
import {
  type FailedContext,
  failedPage,
  notFoundPage,
  tooManySearchesPage,
} from "./pages/failed.tsx";
import { placeholderPage } from "./pages/placeholder.tsx";
import { SEARCH_PATH } from "./pages/search.tsx";
import { match, ROUTES, type RouteResult, respond } from "./routes.ts";
import { isSubscriptionPath, serveSubscription } from "./subscribe.ts";

export type { DeskVars } from "./desk/config.ts";
export type { Connection, DeskOptions } from "./desk/serve.ts";
export { frontPage } from "./pages/front.tsx";
export { placeholderPage } from "./pages/placeholder.tsx";
export type { Route, RouteContext, RouteResult } from "./routes.ts";

export type QueryLayer = (request: Request) => ReadQueries | null;

export interface Site {
  fetch(request: Request, connection?: Connection): Promise<Response>;
}

const notFound = () => new Response("not found", { status: 404 });

function redirect(location: string, vary: boolean, permanent = false): Response {
  if (!isSitePath(location)) return notFound();
  const headers: Record<string, string> = { location };
  if (vary) headers.vary = VARY;
  return new Response(null, { status: permanent ? 301 : 302, headers });
}

function tagged(result: RouteResult): RouteResult {
  if (result instanceof Response) return result;
  const own = result.headers?.["cache-tag"];
  const tags = own === undefined ? BOARD_TAG : `${BOARD_TAG}, ${own}`;
  return { ...result, headers: { ...result.headers, "cache-tag": tags } };
}

const isHtml = (res: Response) => res.headers.get("content-type")?.startsWith("text/html") === true;

async function missing(ctx: FailedContext, q: ReadQueries): Promise<Response> {
  const edition = await q.edition().catch(() => undefined);
  return respond(notFoundPage(ctx, edition));
}

export interface SiteOptions {
  cards?: ShareCards | null;
  fixtures?: boolean;
  passes?: (error: unknown) => boolean;
  desk?: DeskOptions;
  subscriptions?: Subscriptions | null;
  api?: ApiOptions;
  cache?: PageCache | null;
  cacheScope?: () => Promise<string>;
  forward?: (url: URL) => Promise<Response>;
  shared?: boolean;
}

function sharedFor(res: Response, seconds: number): Response {
  const headers = new Headers(res.headers);
  headers.set(
    "cache-control",
    res.status === 200 && seconds > 0 ? `public, max-age=${seconds}` : "no-store",
  );
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

const SINCE_FIELD = /(<input type="hidden" name="since" value=")\d+(")/g;

async function restamped(res: Response, now: number): Promise<Response> {
  if (res.status !== 200 || !isHtml(res)) return res;
  const text = await res.text();
  const headers = new Headers(res.headers);
  headers.delete("content-length");
  return new Response(text.replace(SINCE_FIELD, `$1${now}$2`), {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

function unshared(res: Response): Response {
  const headers = new Headers(res.headers);
  headers.delete("cache-control");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

function isNowhere(url: URL): boolean {
  const path = url.pathname;
  return (
    !hasLanguage(path) &&
    !isRootFile(path) &&
    !isCardPath(path) &&
    !isSubscriptionPath(path) &&
    match(ROUTES, url) === null
  );
}

export const BASELINE_HEADERS: Readonly<Record<string, string>> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
  "content-security-policy": contentSecurityPolicy(),
};

function contentSecurityPolicy(extra: readonly string[] = [], images = false): string {
  const umami = [
    "https://cloud.umami.is",
    "https://gateway.umami.is",
    "https://api-gateway.umami.dev",
  ];
  const plausible = ["https://plausible.io"];
  const google = [
    "https://www.googletagmanager.com",
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
  ];
  return [
    "default-src 'self'",
    `script-src 'self' ${THEME_SCRIPT_HASH} ${[umami[0], ...plausible, google[0], ...extra].join(" ")}`,
    "script-src-attr 'none'",
    "style-src 'self'",
    images ? "img-src 'self' data: https:" : `img-src 'self' data: ${google.join(" ")}`,
    "font-src 'self'",
    `connect-src 'self' ${[...umami, ...plausible, ...google, ...extra].join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
  ].join("; ");
}

export function counterPolicy(
  meta: Pick<SiteMeta, "analytics" | "counterScripts"> & { newsImages?: boolean },
): string | null {
  const listed = new Set([
    new URL(UMAMI_CLOUD_SCRIPT).origin,
    new URL(PLAUSIBLE_CLOUD_SCRIPT).origin,
  ]);
  const extra = new Set<string>();
  const on = [
    [meta.analytics.umami, meta.counterScripts.umami],
    [meta.analytics.plausible, meta.counterScripts.plausible],
  ] as const;
  for (const [id, script] of on) {
    const origin = new URL(script).origin;
    if (id !== null && !listed.has(origin)) extra.add(origin);
  }
  const images = meta.newsImages === true;
  return extra.size === 0 && !images ? null : contentSecurityPolicy([...extra], images);
}

function withCounters(
  res: Response,
  meta: Pick<SiteMeta, "analytics" | "counterScripts" | "newsImages">,
) {
  const policy = counterPolicy(meta);
  if (policy === null || !isHtml(res)) return res;
  const headers = new Headers(res.headers);
  headers.set("content-security-policy", policy);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export function withBaseline(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [name, value] of Object.entries(BASELINE_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  if (isHtml(res) && !headers.has("link")) {
    headers.set("link", AGENT_LINK_HEADER);
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export function createSite(queries: QueryLayer, options: SiteOptions = {}): Site {
  const site = createBareSite(queries, options);
  return {
    async fetch(request, connection) {
      return withBaseline(await site.fetch(request, connection));
    },
  };
}

function createBareSite(queries: QueryLayer, options: SiteOptions): Site {
  const cards = options.cards ?? null;
  const subscriptions = options.subscriptions ?? null;
  const fixtures = options.fixtures ?? false;
  const passes = options.passes ?? (() => false);
  const desk = options.desk ?? { vars: {}, actions: null };
  const api = options.api ?? { limiter: createRateLimiter(() => Date.now()) };
  const cache = options.cache ?? null;
  const cacheScope = options.cacheScope ?? (() => Promise.resolve(""));
  const forward = options.forward ?? null;
  const shared = options.shared === true;
  return {
    async fetch(request, connection = { address: null }) {
      const url = new URL(request.url);
      if (url.pathname === "/health") return Response.json({ ok: true });
      if (isDeskPath(url.pathname)) {
        const timeZone = async () => {
          try {
            return (await queries(request)?.siteMeta())?.timeZone ?? "UTC";
          } catch {
            return "UTC";
          }
        };
        return serveDesk(request, desk, connection, timeZone);
      }
      const old = oldAddress(url.pathname, request.method);
      if (old?.kind === "gone") return new Response("gone", { status: 410 });
      if (old?.kind === "moved" && isSitePath(old.location)) {
        return new Response(null, {
          status: 301,
          headers: { location: old.location + url.search },
        });
      }
      if (isApiPath(url.pathname)) return serveApi(request, url, queries(request), api);
      if (url.pathname === MCP_PATH) return serveMcp(request, url, queries(request), api);
      if (url.pathname === SERVER_CARD_PATH) {
        const q = queries(request);
        if (q === null || (request.method !== "GET" && request.method !== "HEAD")) {
          return notFound();
        }
        return serveServerCard(url, await q.siteMeta());
      }
      const bare: FailedContext = { url, lang: "en", meta: null };
      if (isNowhere(url)) return respond(notFoundPage(bare));
      const q = queries(request);
      if (q === null) {
        return respond(match(ROUTES, url) === null ? notFoundPage(bare) : placeholderPage());
      }
      let meta: Awaited<ReturnType<typeof q.siteMeta>>;
      try {
        meta = await q.siteMeta();
      } catch (error) {
        if (passes(error)) throw error;
        console.error("site settings did not load", error);
        return respond(failedPage(bare));
      }
      if (isCardPath(url.pathname)) return serveCard(url, q, meta, cards);
      const at = locate(url.pathname, meta);
      if (at.kind === "redirect") return redirect(at.location + url.search, false, at.permanent);
      const file = serveFile(url, at.path, at.lang, at.prefixed, q, meta);
      if (file !== null) return file;
      const target = new URL(url);
      target.pathname = at.path;
      const failed: FailedContext = { url, lang: at.lang, meta };
      if (isSubscriptionPath(at.path)) {
        try {
          return await serveSubscription({
            ctx: {
              request,
              url,
              params: {},
              lang: at.lang,
              queries: q,
              cards: cards !== null,
              fixtures,
            },
            path: at.path,
            subscriptions,
            connection,
            missing: () => missing(failed, q),
          });
        } catch (error) {
          if (passes(error)) throw error;
          console.error(`${at.path} did not load`, error instanceof Error ? error.name : "error");
          return respond(failedPage(failed));
        }
      }
      const found = match(ROUTES, target);
      if (found === null) return withCounters(await missing(failed, q), meta);
      const varies = !at.prefixed && meta.languages.length > 1;
      if (target.pathname === SEARCH_PATH && !shared) {
        const over = await overLimit(request, "search", meta.apiRateLimit, api);
        if (over !== null) {
          const lang =
            varies && isArrival(request)
              ? preferredLanguage(request.headers.get("accept-language"), meta)
              : at.lang;
          const wait = over.headers.get("retry-after") ?? "";
          return respond(tooManySearchesPage({ ...failed, lang }, wait));
        }
      }
      if (varies && isArrival(request)) {
        const wanted = preferredLanguage(request.headers.get("accept-language"), meta);
        if (wanted !== at.lang) return redirect(pathIn(at.path, wanted, meta) + url.search, true);
      }
      const ctx = {
        request,
        url,
        params: found.params,
        lang: at.lang,
        queries: q,
        cards: cards !== null,
        fixtures,
      };
      const cacheable = request.method === "GET" && url.search === "";
      let res: Response | null = null;
      let cached = false;
      if (forward !== null && cacheable && meta.siteSharedCacheSeconds > 0) {
        try {
          res = unshared(await forward(url));
          cached = true;
        } catch (error) {
          console.error(
            `[site] shared cache failed: ${error instanceof Error ? error.name : "error"}`,
          );
        }
      }
      const key =
        res === null && cache !== null && cacheable
          ? `${await cacheScope()} ${meta.privacyChangedAt ?? "-"} ${url.origin} ${at.lang} ${at.path}`
          : null;
      const maxAgeMs = meta.siteCacheSeconds * 1000;
      if (key !== null) {
        res = cache?.get(key, maxAgeMs) ?? null;
        cached = res !== null;
      }
      if (res === null) {
        try {
          res = respond(tagged(await found.route.handle(ctx)));
        } catch (error) {
          if (passes(error)) throw error;
          console.error(`${at.path} did not load`, error);
          res = respond(failedPage(failed));
        }
        if (res.status === 404 && !isHtml(res)) res = await missing(failed, q);
        if (key !== null && cache !== null) res = await cache.put(key, res, maxAgeMs);
      }
      if (shared) res = sharedFor(res, cacheable ? meta.siteSharedCacheSeconds : 0);
      else if (cached && meta.mail.enabled) res = await restamped(res, Date.now());
      res = withCounters(res, meta);
      if (!varies) return res;
      const headers = new Headers(res.headers);
      headers.set("vary", VARY);
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
    },
  };
}
