/**
 * At most `limit` requests to one host at a time (#scan politeness).
 *
 * A bundle group can hold many feeds on one host (a hundred blogs on
 * zenn.dev): fetched all at once they draw 429s, as the source check of
 * 2026-12-20 saw. Requests to other hosts are not held back. A URL that does
 * not parse is keyed by itself, so it waits for nothing.
 */
export function perHost<T>(
  limit: number,
  run: (url: string) => Promise<T>,
): (url: string) => Promise<T> {
  const max = Math.max(1, Math.floor(limit));
  const lanes = new Map<string, { active: number; waiting: (() => void)[] }>();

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
      return await run(url);
    } finally {
      mine.active--;
      const next = mine.waiting.shift();
      if (next) next();
      else if (mine.active === 0) lanes.delete(host);
    }
  };
}
