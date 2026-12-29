import { type Db, scanResults, sourceGroups } from "@bd/db";
import type { Blobs } from "@bd/ports";
import { and, eq, lt, max } from "drizzle-orm";
import { type Adapter, ParseError } from "../sources/adapter.ts";
import { type FetchResult, fetchSource, userAgent } from "../sources/http.ts";
import type { LaunchGroup } from "../sources/launch-groups.ts";
import { atMost, type GiveUp, perHost } from "./host-limit.ts";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";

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
  sleep?: (ms: number) => Promise<void>;
}

export interface ScanOutput {
  fetched: string[];
  missing: string[];
  notDue: string[];
  noAdapter: string[];
  off: string[];
}

export interface RawResponse {
  url: string;
  status: number;
  contentType: string | null;
  body: string;
}

export interface RawScan {
  groupId: string;
  slot: string;
  fetchedAt: number;
  responses: RawResponse[];
  parts?: number[];
}

export function rawKey(slot: string, groupId: string): string {
  return `raw/${slot}/${groupId}.json`;
}

export function rawPartKey(slot: string, groupId: string, index: number): string {
  return `raw/${slot}/scan/${groupId}/${index}.json`;
}

const decode = (bytes: Uint8Array) => JSON.parse(new TextDecoder().decode(bytes)) as unknown;

export async function readRawScan(
  blobs: Blobs,
  slot: string,
  groupId: string,
): Promise<RawScan | null> {
  const bytes = await blobs.get(rawKey(slot, groupId));
  return bytes === null ? null : (decode(bytes) as RawScan);
}

export async function* rawResponses(blobs: Blobs, raw: RawScan): AsyncGenerator<RawResponse> {
  yield* raw.responses;
  for (const index of raw.parts ?? []) {
    const bytes = await blobs.get(rawPartKey(raw.slot, raw.groupId, index));
    if (bytes !== null) yield decode(bytes) as RawResponse;
  }
}

export function slotStart(slot: string): number {
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/.exec(slot);
  if (!m) throw new Error(`not a slot id: ${slot}`);
  const [, y, mo, d, h, mi] = m.map(Number) as [number, number, number, number, number, number];
  return Date.UTC(y, mo - 1, d, h, mi);
}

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
  parts: number[];
}

function parseFailure(err: unknown): string {
  return err instanceof ParseError ? `parse: ${err.message}` : `parse: ${(err as Error)?.name}`;
}

async function scanGroup(
  group: LaunchGroup,
  adapter: Adapter,
  nowMs: number,
  fetchOne: (url: string) => Promise<FetchResult>,
  store: (index: number, response: RawResponse) => Promise<void>,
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

  type Outcome =
    | { ok: true; status: number; items: number }
    | { ok: false; status: number | null; error: string };
  const outcomes = await Promise.all(
    urls.map(async (u, index): Promise<Outcome> => {
      const answer = await fetchOne(u);
      if (!answer.ok) return { ok: false, status: answer.status, error: answer.error };
      try {
        let items: number;
        try {
          items = adapter.parse(answer.body, answer.url).length;
        } catch (err) {
          return { ok: false, status: answer.status, error: parseFailure(err) };
        }
        const { url, status, contentType, body } = answer;
        await store(index, { url, status, contentType, body });
        return { ok: true, status, items };
      } finally {
        answer.release?.();
      }
    }),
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

function partStore(blobs: Blobs, slot: string, groupId: string) {
  return (index: number, response: RawResponse) =>
    blobs.put(rawPartKey(slot, groupId, index), JSON.stringify(response), "application/json");
}

function putIndex(blobs: Blobs, slot: string, scan: GroupScan, fetchedAt: number) {
  const raw: RawScan = { groupId: scan.groupId, slot, fetchedAt, responses: [], parts: scan.parts };
  return blobs.put(rawKey(slot, scan.groupId), JSON.stringify(raw), "application/json");
}

async function lastGoodScans(db: Db, slot: string): Promise<Map<string, string>> {
  const rows = await db
    .select({ groupId: scanResults.groupId, slot: max(scanResults.slot) })
    .from(scanResults)
    .where(and(eq(scanResults.ok, true), lt(scanResults.slot, slot)))
    .groupBy(scanResults.groupId);
  return new Map(rows.flatMap((r) => (r.slot === null ? [] : [[r.groupId, r.slot] as const])));
}

export function scanStep(deps: ScanDeps): Step {
  return {
    name: "scan",
    async run(ctx): Promise<ScanOutput> {
      const nowMs = ctx.now();
      const { settings } = await readSettings(ctx.db, nowMs);
      const places = atMost(settings.fetchConcurrency);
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
            hold: () => places.enter(),
            ...(deps.sleep ? { sleep: deps.sleep } : {}),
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
          scanGroup(group, adapter, nowMs, fetchOne, partStore(deps.blobs, ctx.slot, group.id)),
        ),
      );

      for (const scan of scans) {
        if (!scan.ok) {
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
      const clear = ctx.db.delete(scanResults).where(eq(scanResults.slot, ctx.slot));
      await ctx.db.batch([clear, ...rows.map((row) => ctx.db.insert(scanResults).values(row))]);
      return output;
    },
  };
}

export interface Rescan {
  output: ScanOutput;
  tried: string[];
  recovered: string[];
}

export async function missedGroups(db: Db, slot: string): Promise<string[]> {
  const rows = await db
    .select({ groupId: scanResults.groupId })
    .from(scanResults)
    .where(and(eq(scanResults.slot, slot), eq(scanResults.ok, false)));
  return rows.map((r) => r.groupId);
}

export async function rescanMissing(
  deps: ScanDeps,
  db: Db,
  slot: string,
  nowMs: number,
  before: ScanOutput,
): Promise<Rescan> {
  const { settings } = await readSettings(db, nowMs);
  const places = atMost(settings.fetchConcurrency);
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
        hold: () => places.enter(),
        ...(deps.sleep ? { sleep: deps.sleep } : {}),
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
      scanGroup(group, adapter, nowMs, fetchOne, partStore(deps.blobs, slot, group.id)),
    ),
  );

  const recovered: string[] = [];
  for (const scan of scans) {
    if (!scan.ok) continue;
    await putIndex(deps.blobs, slot, scan, nowMs);
    recovered.push(scan.groupId);
  }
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
  const output = await scanOutputFromRows(db, slot, before);
  return { output, tried: scans.map((s) => s.groupId), recovered };
}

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
