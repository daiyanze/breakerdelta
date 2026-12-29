import { type Edition, EditionSchema } from "@bd/contracts";
import type { Beat } from "./beats.ts";

export const BOARD_PATH = "/api/v1/board";
export const BOARD_TIMEOUT_MS = 3_000;
export const BOARD_TTL_MS = 5 * 60_000;
export const FAILURE_TTL_MS = 60_000;

export type SiteFetch = (request: Request) => Promise<Response>;

export interface BoardCache {
  get(slug: string): Promise<Edition | null | undefined>;
  put(slug: string, board: Edition | null, ttlMs: number): Promise<void>;
}

export interface BoardReaderOptions {
  reach: (beat: Beat) => SiteFetch | null;
  cache: BoardCache;
  timeoutMs?: number;
  log?: (line: string) => void;
}

export type Background = (work: Promise<unknown>) => void;

export type BoardReader = (beat: Beat, background?: Background) => Promise<Edition | null>;

export function createBoardReader(options: BoardReaderOptions): BoardReader {
  const timeoutMs = options.timeoutMs ?? BOARD_TIMEOUT_MS;
  const log = options.log ?? (() => {});
  return async (beat, background) => {
    const kept = await options.cache.get(beat.slug).catch((err: unknown) => {
      log(`[landing] ${beat.slug} board cache read: error ${(err as Error)?.name ?? "unknown"}`);
      return undefined;
    });
    if (kept !== undefined) return kept;
    const board = await fetchBoard(beat, options.reach(beat), timeoutMs, log);
    const write = options.cache
      .put(beat.slug, board, board === null ? FAILURE_TTL_MS : BOARD_TTL_MS)
      .catch((err: unknown) => {
        log(`[landing] ${beat.slug} board cache write: error ${(err as Error)?.name ?? "unknown"}`);
      });
    if (background === undefined) await write;
    else background(write);
    return board;
  };
}

async function fetchBoard(
  beat: Beat,
  reach: SiteFetch | null,
  timeoutMs: number,
  log: (line: string) => void,
): Promise<Edition | null> {
  const fail = (why: string) => {
    log(`[landing] ${beat.slug} board: ${why}`);
    return null;
  };
  if (reach === null) return fail("no way to reach the site");
  const signal = AbortSignal.timeout(timeoutMs);
  let res: Response | undefined;
  const release = () => void res?.body?.cancel().catch(() => {});
  try {
    const request = new Request(beat.origin + BOARD_PATH, {
      headers: { accept: "application/json" },
      signal,
    });
    res = await Promise.race([reach(request), aborted(signal)]);
    if (!res.ok) {
      release();
      return fail(`status ${res.status}`);
    }
    const parsed = EditionSchema.safeParse(await Promise.race([res.json(), aborted(signal)]));
    return parsed.success ? parsed.data : fail("body refused by the schema");
  } catch (err) {
    release();
    return fail(signal.aborted ? "timeout" : `error ${(err as Error).name}`);
  }
}

function aborted(signal: AbortSignal): Promise<never> {
  return new Promise((_, reject) => {
    if (signal.aborted) reject(signal.reason);
    signal.addEventListener("abort", () => reject(signal.reason), { once: true });
  });
}

export function memoryBoardCache(now: () => number = () => Date.now()): BoardCache {
  const kept = new Map<string, { board: Edition | null; until: number }>();
  return {
    async get(slug) {
      const entry = kept.get(slug);
      if (entry === undefined || entry.until <= now()) return undefined;
      return entry.board;
    },
    async put(slug, board, ttlMs) {
      kept.set(slug, { board, until: now() + ttlMs });
    },
  };
}
