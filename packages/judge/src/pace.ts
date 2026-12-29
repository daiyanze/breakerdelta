export type LimitWindow = "minute" | "day";

export interface RateLimit {
  retryAfterMs?: number;
  window?: LimitWindow;
}

export interface ProviderGate {
  enter(provider: string): Promise<boolean>;
  limited(provider: string, limit: RateLimit): boolean;
}

export interface GateOptions {
  spacingMs: number;
  maxWaitMs: number;
  budgetMs: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

const MINUTE_MS = 60_000;
const DAY_HOLD_MS = 60 * MINUTE_MS;

export function providerGate(options: GateOptions): ProviderGate {
  const now = options.now ?? (() => Date.now());
  const sleep =
    options.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  const next = new Map<string, number>();
  let waited = 0;
  return {
    async enter(provider) {
      const free = next.get(provider);
      if (free === undefined) return true;
      const t = now();
      const at = Math.max(t, free);
      const wait = at - t;
      if (wait > options.maxWaitMs || waited + wait > options.budgetMs) return false;
      next.set(provider, at + options.spacingMs);
      waited += wait;
      if (wait > 0) await sleep(wait);
      return true;
    },
    limited(provider, limit) {
      const hold = limit.retryAfterMs ?? (limit.window === "day" ? DAY_HOLD_MS : MINUTE_MS);
      const t = now();
      next.set(provider, Math.max(next.get(provider) ?? t, t + hold));
      return hold <= options.maxWaitMs;
    },
  };
}

export function readRetryAfter(value: string | null, nowMs: number): number | undefined {
  if (value === null) return undefined;
  const text = value.trim();
  if (/^\d+(\.\d+)?$/.test(text)) return Math.ceil(Number(text) * 1000);
  const at = Date.parse(text);
  return Number.isNaN(at) ? undefined : Math.max(0, at - nowMs);
}

export function readRateLimitBody(body: string): RateLimit {
  const text = body.slice(0, 8192);
  const out: RateLimit = {};
  const delay = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(text);
  if (delay?.[1] !== undefined) out.retryAfterMs = Math.ceil(Number(delay[1]) * 1000);
  const day = /per ?day|\((?:RPD|TPD)\)/i.test(text);
  const minute = /per ?minute|\((?:RPM|TPM)\)/i.test(text);
  if (day && !minute) out.window = "day";
  else if (minute && !day) out.window = "minute";
  return out;
}
