import { normaliseUrl } from "@bd/core";
import { type Db, echoes } from "@bd/db";
import type { Blobs } from "@bd/ports";
import { sql } from "drizzle-orm";
import { type Adapter, ParseError, type SourceItem } from "../sources/adapter.ts";
import { imageAddress } from "../sources/image.ts";
import type { Step, StepContext } from "./runner.ts";
import { rawResponses, readRawScan, type ScanOutput } from "./scan.ts";
import { readSettings } from "./settings.ts";

export interface IngestDeps {
  blobs: Blobs;
  adapters: Readonly<Record<string, Adapter>>;
}

export interface IngestOutput {
  items: number;
  newEchoes: number;
  knownEchoes: number;
  dropped: { badUrl: number; filtered: number; duplicate: number; otherGroup: number };
  unreadable: string[];
}

export const MAX_TITLE = 500;

const CHUNK = 500;

const SIGHTING_REFRESH_MS = 12 * 3_600_000;

const fold = (text: string) => text.normalize("NFKC").toLowerCase();

export function passesKeywords(
  title: string,
  include: readonly string[],
  exclude: readonly string[],
): boolean {
  const t = fold(title);
  const words = (list: readonly string[]) => list.map((w) => fold(w).trim()).filter((w) => w);
  const inc = words(include);
  if (inc.length > 0 && !inc.some((w) => t.includes(w))) return false;
  return !words(exclude).some((w) => t.includes(w));
}

export async function echoId(url: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(url));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `e${hex.slice(0, 24)}`;
}

function cut(title: string): string {
  const chars = [...title];
  return chars.length > MAX_TITLE ? `${chars.slice(0, MAX_TITLE - 1).join("")}…` : title;
}

interface Kept {
  url: string;
  groupId: string;
  title: string;
  publishedAt: number | null;
  heat: number;
  image: string | null;
  seenAt: number;
}

export function own(text: string): string {
  return new TextDecoder().decode(new TextEncoder().encode(text));
}

export function ownItem(item: SourceItem): SourceItem {
  return {
    url: own(item.url),
    title: own(item.title),
    publishedAt: item.publishedAt,
    heat: item.heat,
    ...(item.image === undefined ? {} : { image: own(item.image) }),
  };
}

async function readGroup(
  blobs: Blobs,
  adapter: Adapter | undefined,
  slot: string,
  groupId: string,
) {
  if (!adapter) return null;
  try {
    const raw = await readRawScan(blobs, slot, groupId);
    if (raw === null) return null;
    const items: SourceItem[] = [];
    for await (const r of rawResponses(blobs, raw)) {
      for (const item of adapter.parse(r.body, r.url)) items.push(ownItem(item));
    }
    return { items, fetchedAt: raw.fetchedAt };
  } catch (err) {
    if (err instanceof ParseError || err instanceof SyntaxError) return null;
    throw err;
  }
}

function chunks<T>(rows: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK) out.push(rows.slice(i, i + CHUNK));
  return out;
}

async function existing(db: Db, urls: readonly string[]) {
  const found = new Map<string, { id: string; groupId: string; firstSlot: string }>();
  for (const part of chunks(urls)) {
    const rows = await db
      .select({
        id: echoes.id,
        url: echoes.url,
        groupId: echoes.groupId,
        firstSlot: echoes.firstSlot,
      })
      .from(echoes)
      .where(sql`${echoes.url} IN (SELECT value FROM json_each(${JSON.stringify(part)}))`);
    for (const { url, ...echo } of rows) found.set(url, echo);
  }
  return found;
}

async function latestHeat(db: Db, slot: string, ids: readonly string[]) {
  const found = new Map<string, { heat: number; seenAt: number }>();
  for (const part of chunks(ids)) {
    const rows = await db.values<[string, number, number]>(sql`
      SELECT m.echo_id, m.heat, m.seen_at FROM echo_metrics m
      WHERE m.echo_id IN (SELECT value FROM json_each(${JSON.stringify(part)}))
        AND m.slot = (SELECT MAX(x.slot) FROM echo_metrics x
          WHERE x.echo_id = m.echo_id AND x.slot < ${slot})`);
    for (const [id, heat, seenAt] of rows) found.set(id, { heat, seenAt });
  }
  return found;
}

export function ingestStep(deps: IngestDeps): Step {
  return {
    name: "ingest",
    async run(ctx: StepContext): Promise<IngestOutput> {
      const scan = ctx.outputs.get("scan") as ScanOutput | undefined;
      if (!scan) throw new Error("ingest runs after scan: no scan output for this slot");
      const nowMs = ctx.now();
      const { settings } = await readSettings(ctx.db, nowMs);

      const output: IngestOutput = {
        items: 0,
        newEchoes: 0,
        knownEchoes: 0,
        dropped: { badUrl: 0, filtered: 0, duplicate: 0, otherGroup: 0 },
        unreadable: [],
      };

      const byUrl = new Map<string, Kept[]>();
      for (const groupId of scan.fetched) {
        const read = await readGroup(deps.blobs, deps.adapters[groupId], ctx.slot, groupId);
        if (read === null) {
          output.unreadable.push(groupId);
          continue;
        }
        const { items, fetchedAt } = read;
        const images = settings.newsImages && !settings.newsImagesOffGroups.includes(groupId);
        output.items += items.length;
        for (const item of items) {
          const url = normaliseUrl(item.url);
          if (url === null) {
            output.dropped.badUrl++;
            continue;
          }
          if (!passesKeywords(item.title, settings.keywordsInclude, settings.keywordsExclude)) {
            output.dropped.filtered++;
            continue;
          }
          const seen = byUrl.get(url) ?? [];
          seen.push({
            url,
            groupId,
            title: cut(item.title),
            publishedAt: item.publishedAt,
            heat: item.heat ?? 0,
            image: images ? imageAddress(item.image, url) : null,
            seenAt: fetchedAt,
          });
          byUrl.set(url, seen);
        }
      }

      const found = await existing(ctx.db, [...byUrl.keys()]);
      const created: (Kept & { id: string })[] = [];
      const metrics: { id: string; heat: number; seenAt: number }[] = [];
      const known: { id: string; heat: number; seenAt: number }[] = [];
      for (const [url, seen] of byUrl) {
        const echo = found.get(url);
        const item = echo ? seen.find((s) => s.groupId === echo.groupId) : seen[0];
        if (!item) {
          output.dropped.otherGroup += seen.length;
          continue;
        }
        output.dropped.duplicate += seen.length - 1;
        if (echo) {
          if (echo.firstSlot === ctx.slot) output.newEchoes++;
          else output.knownEchoes++;
          known.push({ id: echo.id, heat: item.heat, seenAt: item.seenAt });
          continue;
        }
        const id = await echoId(url);
        created.push({ ...item, id });
        metrics.push({ id, heat: item.heat, seenAt: item.seenAt });
        output.newEchoes++;
      }
      const before = await latestHeat(
        ctx.db,
        ctx.slot,
        known.map((k) => k.id),
      );
      for (const k of known) {
        const last = before.get(k.id);
        if (
          last === undefined ||
          last.heat !== k.heat ||
          last.seenAt <= k.seenAt - SIGHTING_REFRESH_MS
        ) {
          metrics.push(k);
        }
      }

      const writes = [
        ...chunks(created).map((part) =>
          ctx.db.run(sql`INSERT INTO echoes
              (id, url, group_id, title, published_at, first_seen_at, first_slot, image_url)
            SELECT json_extract(value, '$.id'), json_extract(value, '$.url'),
              json_extract(value, '$.groupId'), json_extract(value, '$.title'),
              json_extract(value, '$.publishedAt'), json_extract(value, '$.seenAt'), ${ctx.slot},
              json_extract(value, '$.image')
            FROM json_each(${JSON.stringify(part)}) WHERE true
            ON CONFLICT (url) DO NOTHING`),
        ),
        ...chunks(metrics).map((part) =>
          ctx.db.run(sql`INSERT INTO echo_metrics (echo_id, slot, heat, seen_at)
            SELECT json_extract(value, '$.id'), ${ctx.slot}, json_extract(value, '$.heat'),
              json_extract(value, '$.seenAt')
            FROM json_each(${JSON.stringify(part)}) WHERE true
            ON CONFLICT (echo_id, slot) DO UPDATE SET heat = excluded.heat, seen_at = excluded.seen_at`),
        ),
      ];
      const [first, ...rest] = writes;
      if (first) await ctx.db.batch([first, ...rest]);
      return output;
    },
  };
}
