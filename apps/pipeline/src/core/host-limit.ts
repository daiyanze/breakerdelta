/**
 * At most `limit` requests to one host at a time (#scan politeness).
 *
 * A bundle group can hold many feeds on one host (a hundred blogs on
 * zenn.dev): fetched all at once they draw 429s, as the source check of
 * 2026-12-20 saw. Requests to other hosts are not held back. A URL that does
 * not parse is keyed by itself, so it waits for nothing.
 *
 * With `giveUp`, a host whose answer says it is unreachable is not asked
 * again in this run: every later URL on it gets `skipped(url, answer)` at
 * once. Without it a dead host with a hundred feeds would hold the run for
 * fifty rounds of timeouts and retries.
 */
export interface GiveUp<T> {
  /** True when this answer means the host is not worth asking again now. */
  when(answer: T): boolean;
  /** The answer for a URL on a host that was given up. */
  skipped(url: string, cause: T): T;
}

export function perHost<T>(
  limit: number,
  run: (url: string) => Promise<T>,
  giveUp?: GiveUp<T>,
): (url: string) => Promise<T> {
  const max = Math.max(1, Math.floor(limit));
  const lanes = new Map<string, { active: number; waiting: (() => void)[] }>();
  const down = new Map<string, T>();

  const hostOf = (url: string): string => {
    try {
      return new URL(url).hostname.toLowerCase();
    } catch {
      return url;
    }
  };

  return async (url: string): Promise<T> => {
    const host = hostOf(url);
    let lane = lanes.get(host);
    if (!lane) {
      lane = { active: 0, waiting: [] };
      lanes.set(host, lane);
    }
    const mine = lane;
    if (mine.active >= max) await new Promise<void>((resolve) => mine.waiting.push(resolve));
    mine.active++;
    try {
      const cause = down.get(host);
      if (giveUp && cause !== undefined) return giveUp.skipped(url, cause);
      const answer = await run(url);
      if (giveUp?.when(answer) && !down.has(host)) down.set(host, answer);
      return answer;
    } finally {
      mine.active--;
      const next = mine.waiting.shift();
      if (next) next();
      else if (mine.active === 0) lanes.delete(host);
    }
  };
}

/** A limit on tasks running at once; see `atMost`. */
export interface AtMost {
  <T>(task: () => Promise<T>): Promise<T>;
  /**
   * Waits for `wait` with the caller's place given up, then takes a place
   * again: a task sleeping between retries holds no body, so it does not
   * keep another URL waiting.
   */
  aside<T>(wait: Promise<T>): Promise<T>;
}

/**
 * At most `limit` tasks at a time, over every host: a task waits for a free
 * place before it starts. The scan step runs each source URL's fetch, parse
 * and store as one task, so no more than `limit` bodies are in memory at
 * once (exceededMemory since #750). A retry's wait is put `aside`.
 */
export function atMost(limit: number): AtMost {
  const max = Math.max(1, Math.floor(limit));
  let active = 0;
  const waiting: (() => void)[] = [];
  const take = async () => {
    if (active >= max) await new Promise<void>((resolve) => waiting.push(resolve));
    active++;
  };
  const give = () => {
    active--;
    waiting.shift()?.();
  };
  const run = async <T>(task: () => Promise<T>): Promise<T> => {
    await take();
    try {
      return await task();
    } finally {
      give();
    }
  };
  const aside = async <T>(wait: Promise<T>): Promise<T> => {
    give();
    try {
      return await wait;
    } finally {
      await take();
    }
  };
  return Object.assign(run, { aside });
}
