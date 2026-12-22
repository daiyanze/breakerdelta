/**
 * Pacing a run's model calls after a provider says 429 (rate limited).
 *
 * Free model tiers limit requests and tokens per minute and per day. A run
 * that keeps asking after a 429 only spends quota: on 2026-12-22 a run made
 * over a thousand calls and nearly all of them were 429s. So one gate is
 * shared by every chain of a run, and per provider it:
 *
 * - lets calls go at once while the provider has not said 429;
 * - after a 429, holds that provider until the time the answer gave
 *   (`retry-after`, or Gemini's `retryDelay`), then spaces its calls at
 *   least `spacingMs` apart for the rest of the run;
 * - says to try the same provider once more when that wait is at most
 *   `maxWaitMs`; a longer wait (a daily limit) skips the provider until
 *   then, so the chain moves on to the next one without asking;
 * - never waits more than `budgetMs` in all, so a run stays within its time.
 *
 * Waiting costs no CPU time on Workers; it costs wall time, which the
 * budget bounds.
 */

/** Which limit a 429 was for, as the provider's error says; absent when it does not. */
export type LimitWindow = "minute" | "day";

/** What a 429 answer said about when to ask again and which limit it hit. */
export interface RateLimit {
  /** Milliseconds until the provider takes calls again; absent when it did not say. */
  retryAfterMs?: number;
  window?: LimitWindow;
}

export interface ProviderGate {
  /**
   * Before a call to `provider`: resolves true once the call may go (after
   * any wait), or false when it may not go in this run's budget.
   */
  enter(provider: string): Promise<boolean>;
  /**
   * After a 429 from `provider`: holds it until it takes calls again.
   * True when that is soon enough to try the same provider once more.
   */
  limited(provider: string, limit: RateLimit): boolean;
}

export interface GateOptions {
  /** Least time between two calls to a provider that has said 429 this run. */
  spacingMs: number;
  /** The longest wait after a 429 for which the same provider is asked again. */
  maxWaitMs: number;
  /** The most time the run's calls wait in all. */
  budgetMs: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

/** How long a provider is held after a 429 that said nothing about when. */
const MINUTE_MS = 60_000;
/** ...and after one that named a daily limit without saying when it resets. */
const DAY_HOLD_MS = 60 * MINUTE_MS;

export function providerGate(options: GateOptions): ProviderGate {
  const now = options.now ?? (() => Date.now());
  const sleep =
    options.sleep ?? ((ms: number) => new Promise<void>((done) => setTimeout(done, ms)));
  /** Per provider that said 429: the earliest start of its next call. */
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
      // Taken before the wait, so calls made at the same time line up.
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

/**
 * A `retry-after` header's wait in milliseconds: whole or decimal seconds,
 * or an HTTP date. Absent when missing or unreadable.
 */
export function readRetryAfter(value: string | null, nowMs: number): number | undefined {
  if (value === null) return undefined;
  const text = value.trim();
  if (/^\d+(\.\d+)?$/.test(text)) return Math.ceil(Number(text) * 1000);
  const at = Date.parse(text);
  return Number.isNaN(at) ? undefined : Math.max(0, at - nowMs);
}

/**
 * What a 429's body says, read from at most its first 8 KB: Gemini's
 * `retryDelay` ("37s") and which limit was hit. Groq names it in its message
 * ("tokens per minute (TPM)", "requests per day (RPD)"), Gemini in its quota
 * id (`...PerMinute...`, `...PerDay...`). Only these values are kept, never
 * the text.
 */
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
