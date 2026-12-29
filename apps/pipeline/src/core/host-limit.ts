export interface GiveUp<T> {
  when(answer: T): boolean;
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

export function atMost(limit: number): { enter(): Promise<() => void> } {
  const max = Math.max(1, Math.floor(limit));
  let active = 0;
  const waiting: (() => void)[] = [];
  return {
    async enter() {
      if (active >= max) await new Promise<void>((resolve) => waiting.push(resolve));
      active++;
      let given = false;
      return () => {
        if (given) return;
        given = true;
        active--;
        waiting.shift()?.();
      };
    },
  };
}
