import { type ReadQueries, SettingsSchema } from "@bd/contracts";

export const API_PREFIX = "/api/v1";

export interface ApiRate {
  limit: number;
  windowMs: number;
}

export const API_WINDOW_MS = 60_000;

export const DEFAULT_API_RATE_LIMIT: number = SettingsSchema.shape.apiRateLimit.parse(undefined);

export interface RateLimiter {
  take(client: string, rate: ApiRate): number | null;
}

export function createRateLimiter(now: () => number): RateLimiter {
  let windowStart = Number.NEGATIVE_INFINITY;
  let windowMs = 0;
  let counts = new Map<string, number>();
  return {
    take(client, rate) {
      const t = now();
      if (rate.windowMs !== windowMs || t >= windowStart + windowMs) {
        windowMs = rate.windowMs;
        windowStart = t - (t % windowMs);
        counts = new Map();
      }
      const count = (counts.get(client) ?? 0) + 1;
      counts.set(client, count);
      if (count <= rate.limit) return null;
      return Math.max(1, Math.ceil((windowStart + windowMs - t) / 1000));
    },
  };
}

export interface EdgeRateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export type LimitScope = "api" | "search";

export interface ApiOptions {
  limiter: RateLimiter;
  edge?: EdgeRateLimit | null;
}

export async function overLimit(
  request: Request,
  scope: LimitScope,
  limit: number,
  options: ApiOptions,
): Promise<Response | null> {
  const key = `${scope} ${clientOf(request)}`;
  const edge = options.edge
    ? await options.edge.limit({ key }).catch(() => ({ success: true }))
    : null;
  if (edge !== null && !edge.success) {
    return error(429, "rate limit exceeded", { "retry-after": String(API_WINDOW_MS / 1000) });
  }
  const wait = options.limiter.take(key, { limit, windowMs: API_WINDOW_MS });
  return wait === null ? null : error(429, "rate limit exceeded", { "retry-after": String(wait) });
}

const ENDPOINTS: readonly {
  pattern: URLPattern;
  read(q: ReadQueries, params: Readonly<Record<string, string | undefined>>): Promise<unknown>;
}[] = [
  { pattern: new URLPattern({ pathname: `${API_PREFIX}/board` }), read: (q) => q.edition() },
  {
    pattern: new URLPattern({ pathname: `${API_PREFIX}/topics/:slug` }),
    read: (q, p) => q.topic(p.slug ?? ""),
  },
];

export const isApiPath = (pathname: string) =>
  pathname === API_PREFIX || pathname.startsWith(`${API_PREFIX}/`);

const error = (status: number, message: string, headers: Record<string, string> = {}) =>
  Response.json({ error: message }, { status, headers });

const clientOf = (request: Request) => request.headers.get("cf-connecting-ip") ?? "local";

export async function serveApi(
  request: Request,
  url: URL,
  q: ReadQueries | null,
  options: ApiOptions,
): Promise<Response> {
  const limit = q === null ? DEFAULT_API_RATE_LIMIT : (await q.siteMeta()).apiRateLimit;
  const over = await overLimit(request, "api", limit, options);
  if (over !== null) return over;
  if (request.method !== "GET" && request.method !== "HEAD") {
    return error(405, "the API is read-only", { allow: "GET, HEAD" });
  }
  if (q === null) return error(404, "not found");
  for (const endpoint of ENDPOINTS) {
    const found = endpoint.pattern.exec(url);
    if (found === null) continue;
    const body = await endpoint.read(q, found.pathname.groups);
    if (body === null) return error(404, "not found");
    return Response.json(body);
  }
  return error(404, "not found");
}
