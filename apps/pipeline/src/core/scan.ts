/**
 * The scan step (M1-10, #26): decide which fetch groups are due, fetch them
 * in parallel, store the raw responses, and write one `scan_results` row
 * per group it tried.
 *
 * - **Switches (#76).** Whether a group is on and its `minIntervalMinutes`
 *   are the desk's, in `source_groups` (ADR 0021: `enabled` and
 *   `min_interval_minutes` are the desk's, by UPDATE). A group with a row
 *   there takes both from it; a group with none yet takes the list's
 *   interval and is on. A group switched off is not fetched and gets no
 *   row: it is listed in the output as `off`, not as missing.
 * - **Due.** A group is due when its `minIntervalMinutes` has passed since the slot of its last good scan, measured slot start to
 *   slot start, or when it has never been scanned well. 0 means every run.
 *   A group that is not due gets no row: it is not missing.
 * - **No adapter.** A group without an adapter in `ADAPTERS` is not fetched
 *   yet (M1-06, M1-07). It gets no row either, and is listed in the output.
 * - **Fetched or missing.** A group is fetched when at least one of its URLs
 *   answered with a body its adapter can read; a bundle with one dead feed
 *   still counts. Otherwise it is missing: a row with `ok = false`. Neither
 *   throws, so one failing group cannot stop the others or the run.
 * - **Raw responses.** Each readable response goes to its own blob,
 *   `rawPartKey(slot, groupId, i)` (`i` is the URL's place in the group's
 *   list), as soon as it arrives, and its body is let go: a group of
 *   hundreds of feeds never holds them all in memory, which ran the Worker
 *   out of memory on 2026-12-20 (exceededMemory, 471 feeds in one group).
 *   Then the group's index, `rawKey(slot, groupId)`, lists the stored parts
 *   in URL order. Ingest (M1-11) reads them one at a time (`rawResponses`).
 *
 * Fetch budgets come from settings (invariant 9). Every row of the slot is
 * written in one batch that first removes the slot's earlier rows, so a
 * retried or resumed attempt leaves one row per group; a group missing on
 * that attempt also loses the raw blob an earlier one stored.
 *
 * A retry from the desk (#453) does not run this step again: `rescanMissing`
 * fetches only the groups the slot missed (a row with `ok = false`), adds
 * what they return to the slot's raw responses, and leaves every other
 * group's row and blob as they are. A group fetched in part (a bundle with
 * one dead feed) counts as fetched here, so a retry leaves it too.
 *
 * Fetched content is data (invariant 6): bodies go to the blob only. The
 * step's output and `scan_results.error` hold ids, counts, statuses and
 * this file's own messages, never fetched text.
 */
import { type Db, scanResults, sourceGroups } from "@bd/db";
import type { Blobs } from "@bd/ports";
import { and, eq, lt, max } from "drizzle-orm";
import { type Adapter, ParseError } from "../sources/adapter.ts";
import { type FetchResult, fetchSource, userAgent } from "../sources/http.ts";
import type { LaunchGroup } from "../sources/launch-groups.ts";
import { type AtMost, atMost, type GiveUp, perHost } from "./host-limit.ts";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";

/**
 * A host that could not be reached at all (no status: DNS, refused, timed
 * out) or still said 429 after the retries is not asked again in this scan:
 * its other feeds fail at once with the same cause. A 404 is one feed's
 * problem and stops nothing.
 */
const HOST_DOWN: GiveUp<FetchResult> = {
  when: (r) => !r.ok && (r.status === null || r.status === 429),
  skipped: (url, cause) => ({
    ok: false,
    url,
    status: cause.status,
    error: `host skipped: ${cause.ok ? "" : cause.error}`,
    attempts: 0,
  }),
};

export interface ScanDeps {
  blobs: Blobs;
  fetch: typeof fetch;
  groups: readonly LaunchGroup[];
  adapters: Readonly<Record<string, Adapter>>;
  /** For tests: how a retry waits. */
  sleep?: (ms: number) => Promise<void>;
}

/** What the step returns; the runner stores it in `run_steps.output`. Group ids only. */
export interface ScanOutput {
  /** Scanned well; their raw responses are at `rawKey(slot, id)`. */
  fetched: string[];
  /** Due, but no URL gave a readable response. */
  missing: string[];
  /** Their interval has not passed since their last good scan. */
  notDue: string[];
  /** No adapter yet, so not fetched. */
  noAdapter: string[];
  /** Switched off at the desk (`source_groups.enabled`), so not fetched. */
  off: string[];
}

/** One stored response. */
export interface RawResponse {
  url: string;
  status: number;
  contentType: string | null;
  body: string;
}

/**
 * One fetched group's index, as stored at `rawKey`. Scans since 2026-12-21
 * store each response at `rawPartKey` and list the parts' numbers in
 * `parts`, with `responses` empty; older scans hold every response inline
 * in `responses` and have no `parts`. Readers take both (`rawResponses`).
 */
export interface RawScan {
  groupId: string;
  slot: string;
  /** Epoch ms when the scan started. */
  fetchedAt: number;
  responses: RawResponse[];
  /** The stored parts, in the order of the group's URLs. */
  parts?: number[];
}

export function rawKey(slot: string, groupId: string): string {
  return `raw/${slot}/${groupId}.json`;
}

/** Where the response to a group's `index`-th URL is stored. */
export function rawPartKey(slot: string, groupId: string, index: number): string {
  return `raw/${slot}/scan/${groupId}/${index}.json`;
}

const decode = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(bytes)) as unknown;

/**
 * A group's stored scan for `slot`: its index, or null when there is none.
 * Throws a `SyntaxError` when the index is not JSON.
 */
export async function readRawScan(
  blobs: Blobs,
  slot: string,
  groupId: string,
): Promise<RawScan | null> {
  const bytes = await blobs.get(rawKey(slot, groupId));
  return bytes === null ? null : (decode(bytes) as RawScan);
}

/**
 * The responses of a stored scan, one at a time and in URL order, so the
 * caller can let each body go before the next is read. A part that is gone
 * is skipped; one that is not JSON throws a `SyntaxError`.
 */
export async function* rawResponses(blobs: Blobs, raw: RawScan): AsyncGenerator<RawResponse> {
  yield* raw.responses;
  for (const index of raw.parts ?? []) {
    const bytes = await blobs.get(rawPartKey(raw.slot, raw.groupId, index));
    if (bytes !== null) yield decode(bytes) as RawResponse;
  }
}

/** The start of a slot from `slotId` (`@bd/core`), e.g. "20261201T0900", in epoch ms. */
export function slotStart(slot: string): number {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/.exec(slot);
  if (!m) throw new Error(`not a slot id: ${slot}`);
  const [, y, mo, d, h, mi] = m.map(Number) as [number, number, number, number, number, number];
  return Date.UTC(y, mo - 1, d, h, mi);
}

/** The desk's switches (#76): each group's row in `source_groups`, by id. */
async function switches(
  db: Db,
): Promise<Map<string, { enabled: boolean; minIntervalMinutes: number }>> {
  const rows = await db
    .select({
      id: sourceGroups.id,
      enabled: sourceGroups.enabled,
      minIntervalMinutes: sourceGroups.minIntervalMinutes,
    })
    .from(sourceGroups);
  return new Map(rows.map(({ id, ...rest }) => [id, rest]));
}

/** Whether a group is due in `slot`, given the slot of its last good scan. */
export function isGroupDue(group: LaunchGroup, slot: string, lastGood: string | null): boolean {
  if (lastGood === null || group.minIntervalMinutes <= 0) return true;
  return slotStart(slot) - slotStart(lastGood) >= group.minIntervalMinutes * 60_000;
}

const MAX_ERROR = 200;
const short = (text: string) =>
  text.length > MAX_ERROR ? `${text.slice(0, MAX_ERROR - 1)}…` : text;

interface GroupScan {
  groupId: string;
  ok: boolean;
  httpStatus: number | null;
  itemCount: number;
  error: string | null;
  /** The URLs whose responses were stored, by their place in the list. */
  parts: number[];
}

/** Why a response was not readable, in this file's words only. */
function parseFailure(err: unknown): string {
  // ParseError messages are the adapters' own; any other error may quote the body.
  return err instanceof ParseError ? `parse: ${err.message}` : `parse: ${(err as Error)?.name}`;
}

async function scanGroup(
  group: LaunchGroup,
  adapter: Adapter,
  nowMs: number,
  fetchOne: (url: string) => Promise<FetchResult>,
  store: (index: number, response: RawResponse) => Promise<void>,
  atOnce: AtMost,
): Promise<GroupScan> {
  const result: GroupScan = {
    groupId: group.id,
    ok: false,
    httpStatus: null,
    itemCount: 0,
    error: null,
    parts: [],
  };
  let urls: readonly string[];
  try {
    urls = adapter.urls(group, nowMs);
  } catch (err) {
    return { ...result, error: `urls: ${(err as Error)?.name}` };
  }
  if (urls.length === 0) return { ...result, error: "no URLs to fetch" };

  // Each answer is read and stored as it arrives, and only its outcome is
  // kept. `atOnce` bounds how many URLs, over every group, are between fetch
  // and store at once, so the bodies are never all in memory together.
  type Outcome =
    | { ok: true; status: number; items: number }
    | { ok: false; status: number | null; error: string };
  const outcomes = await Promise.all(
    urls.map(
      (u, index): Promise<Outcome> =>
        atOnce(async (): Promise<Outcome> => {
          const answer = await fetchOne(u);
          if (!answer.ok) return { ok: false, status: answer.status, error: answer.error };
          let items: number;
          try {
            items = adapter.parse(answer.body, answer.url).length;
          } catch (err) {
            return { ok: false, status: answer.status, error: parseFailure(err) };
          }
          const { url, status, contentType, body } = answer;
          await store(index, { url, status, contentType, body });
          return { ok: true, status, items };
        }),
    ),
  );
  const failures: { status: number | null; error: string }[] = [];
  outcomes.forEach((outcome, index) => {
    if (!outcome.ok) {
      failures.push({ status: outcome.status, error: outcome.error });
      return;
    }
    result.itemCount += outcome.items;
    if (result.httpStatus === null) result.httpStatus = outcome.status;
    result.parts.push(index);
  });

  result.ok = result.parts.length > 0;
  const first = failures[0];
  if (first) {
    if (!result.ok) result.httpStatus = first.status;
    result.error = short(
      failures.length === 1 && urls.length === 1
        ? first.error
        : `${failures.length} of ${urls.length} URLs failed; first: ${first.error}`,
    );
  }
  return result;
}

/** Stores one response of a group's scan at its part key. */
function partStore(blobs: Blobs, slot: string, groupId: string) {
  return (index: number, response: RawResponse) =>
    blobs.put(rawPartKey(slot, groupId, index), JSON.stringify(response), "application/json");
}

/** Stores a fetched group's index: its parts, in URL order. */
function putIndex(blobs: Blobs, slot: string, scan: GroupScan, fetchedAt: number) {
  const raw: RawScan = { groupId: scan.groupId, slot, fetchedAt, responses: [], parts: scan.parts };
  return blobs.put(rawKey(slot, scan.groupId), JSON.stringify(raw), "application/json");
}

/** The slot of each group's last good scan before `slot`. */
async function lastGoodScans(db: Db, slot: string): Promise<Map<string, string>> {
  const rows = await db
    .select({ groupId: scanResults.groupId, slot: max(scanResults.slot) })
    .from(scanResults)
    .where(and(eq(scanResults.ok, true), lt(scanResults.slot, slot)))
    .groupBy(scanResults.groupId);
  return new Map(rows.flatMap((r) => (r.slot === null ? [] : [[r.groupId, r.slot] as const])));
}

/** The wait before a retry: the deps' sleep in tests, else a timer. */
function pause(deps: ScanDeps, ms: number): Promise<void> {
  return deps.sleep ? deps.sleep(ms) : new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export function scanStep(deps: ScanDeps): Step {
  return {
    name: "scan",
    async run(ctx): Promise<ScanOutput> {
      const nowMs = ctx.now();
      const { settings } = await readSettings(ctx.db, nowMs);
      const atOnce = atMost(settings.fetchConcurrency);
      const fetchOne = perHost(
        settings.fetchPerHost,
        (url: string) =>
          fetchSource(url, {
            timeoutMs: settings.fetchTimeoutSeconds * 1000,
            userAgent: userAgent(settings.canonicalOrigin),
            retries: settings.fetchRetries,
            retryDelayMs: settings.fetchRetryDelaySeconds * 1000,
            maxBytes: settings.fetchMaxKilobytes * 1024,
            fetch: deps.fetch,
            sleep: (ms) => atOnce.aside(pause(deps, ms)),
          }),
        HOST_DOWN,
      );

      const last = await lastGoodScans(ctx.db, ctx.slot);
      const desk = await switches(ctx.db);
      const output: ScanOutput = {
        fetched: [],
        missing: [],
        notDue: [],
        noAdapter: [],
        off: [],
      };
      const due: { group: LaunchGroup; adapter: Adapter }[] = [];
      for (const listed of deps.groups) {
        const set = desk.get(listed.id);
        const group = set ? { ...listed, minIntervalMinutes: set.minIntervalMinutes } : listed;
        const adapter = deps.adapters[group.id];
        if (set && !set.enabled) output.off.push(group.id);
        else if (!adapter) output.noAdapter.push(group.id);
        else if (!isGroupDue(group, ctx.slot, last.get(group.id) ?? null)) {
          output.notDue.push(group.id);
        } else due.push({ group, adapter });
      }

      const scans = await Promise.all(
        due.map(({ group, adapter }) =>
          scanGroup(
            group,
            adapter,
            nowMs,
            fetchOne,
            partStore(deps.blobs, ctx.slot, group.id),
            atOnce,
          ),
        ),
      );

      for (const scan of scans) {
        if (!scan.ok) {
          // An earlier attempt in this slot may have stored it: a missing
          // group has no raw responses.
          await deps.blobs.delete(rawKey(ctx.slot, scan.groupId));
          output.missing.push(scan.groupId);
          continue;
        }
        await putIndex(deps.blobs, ctx.slot, scan, nowMs);
        output.fetched.push(scan.groupId);
      }

      const rows = scans.map((s) => ({
        slot: ctx.slot,
        groupId: s.groupId,
        ok: s.ok,
        httpStatus: s.httpStatus,
        itemCount: s.itemCount,
        error: s.error,
      }));
      // One insert per row: D1 binds at most 100 values in one statement, and
      // a row has six, so one insert for every group would fail at 17.
      const clear = ctx.db.delete(scanResults).where(eq(scanResults.slot, ctx.slot));
      await ctx.db.batch([clear, ...rows.map((row) => ctx.db.insert(scanResults).values(row))]);
      return output;
    },
  };
}

/** What `rescanMissing` did, by group id. */
export interface Rescan {
  /** The scan step's output with the groups that now answered moved to `fetched`. */
  output: ScanOutput;
  /** Groups fetched again: missing, still on and with an adapter. */
  tried: string[];
  /** Of those, the groups that now answered. */
  recovered: string[];
}

/** The groups `slot` missed: a row with `ok = false`. */
export async function missedGroups(db: Db, slot: string): Promise<string[]> {
  const rows = await db
    .select({ groupId: scanResults.groupId })
    .from(scanResults)
    .where(and(eq(scanResults.slot, slot), eq(scanResults.ok, false)));
  return rows.map((r) => r.groupId);
}

/**
 * A retry's scan (#453): fetches again each group `slot` missed, as the scan
 * step would, whether or not it is due now. Each gets its new row: a group
 * that answers also gets its raw blob, a group still missing keeps no blob
 * and the latest error. A group switched off or without an adapter is not
 * fetched. Groups the slot fetched are not touched. The returned output moves
 * every group of `before.missing` that now has a good row to `fetched`, this
 * call's or an earlier stopped attempt's.
 */
export async function rescanMissing(
  deps: ScanDeps,
  db: Db,
  slot: string,
  nowMs: number,
  before: ScanOutput,
): Promise<Rescan> {
  const { settings } = await readSettings(db, nowMs);
  const atOnce = atMost(settings.fetchConcurrency);
  const fetchOne = perHost(
    settings.fetchPerHost,
    (url: string) =>
      fetchSource(url, {
        timeoutMs: settings.fetchTimeoutSeconds * 1000,
        userAgent: userAgent(settings.canonicalOrigin),
        retries: settings.fetchRetries,
        retryDelayMs: settings.fetchRetryDelaySeconds * 1000,
        maxBytes: settings.fetchMaxKilobytes * 1024,
        fetch: deps.fetch,
        sleep: (ms) => atOnce.aside(pause(deps, ms)),
      }),
    HOST_DOWN,
  );
  const desk = await switches(db);
  const due: { group: LaunchGroup; adapter: Adapter }[] = [];
  for (const id of await missedGroups(db, slot)) {
    const listed = deps.groups.find((g) => g.id === id);
    const adapter = deps.adapters[id];
    if (!listed || !adapter || desk.get(id)?.enabled === false) continue;
    due.push({ group: listed, adapter });
  }
  const scans = await Promise.all(
    due.map(({ group, adapter }) =>
      scanGroup(group, adapter, nowMs, fetchOne, partStore(deps.blobs, slot, group.id), atOnce),
    ),
  );

  const recovered: string[] = [];
  for (const scan of scans) {
    if (!scan.ok) continue;
    await putIndex(deps.blobs, slot, scan, nowMs);
    recovered.push(scan.groupId);
  }
  // One delete and one insert per group, in one batch (D1 binds 100 values a statement).
  const [first, ...rest] = scans.flatMap((s) => [
    db
      .delete(scanResults)
      .where(and(eq(scanResults.slot, slot), eq(scanResults.groupId, s.groupId))),
    db.insert(scanResults).values({
      slot,
      groupId: s.groupId,
      ok: s.ok,
      httpStatus: s.httpStatus,
      itemCount: s.itemCount,
      error: s.error,
    }),
  ]);
  if (first) await db.batch([first, ...rest]);
  // Rows are written after the raw blobs: a group's good row means its blob
  // is there, so the output below may follow the rows (`scanOutputFromRows`).
  const output = await scanOutputFromRows(db, slot, before);
  return { output, tried: scans.map((s) => s.groupId), recovered };
}

/**
 * The scan output after a retry's scan: every group of `before.missing` that
 * now has a good row in `scan_results` moves to `fetched`, whether this call
 * or an earlier stopped attempt wrote that row. A retry resumed after a
 * stopped or failed save of its scan row gets the same output from here.
 */
export async function scanOutputFromRows(
  db: Db,
  slot: string,
  before: ScanOutput,
): Promise<ScanOutput> {
  const answered = await db
    .select({ groupId: scanResults.groupId })
    .from(scanResults)
    .where(and(eq(scanResults.slot, slot), eq(scanResults.ok, true)));
  const back = new Set(answered.map((r) => r.groupId).filter((id) => before.missing.includes(id)));
  return {
    ...before,
    fetched: [...before.fetched, ...[...back].filter((id) => !before.fetched.includes(id))],
    missing: before.missing.filter((id) => !back.has(id)),
  };
}
