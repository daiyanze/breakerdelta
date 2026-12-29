import { echoes, imageHides, wavePoints } from "@bd/db";
import { and, asc, desc, eq, isNotNull, lte } from "drizzle-orm";
import { userAgent } from "../sources/http.ts";
import { checkImage } from "../sources/image.ts";
import { fetchPage } from "../sources/page.ts";
import { keepImage } from "./enrich.ts";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";

type Db = Parameters<Step["run"]>[0]["db"];

export interface ImageBackfillOptions {
  fetch: typeof fetch;
  now: number;
  from?: number | undefined;
  limit?: number | undefined;
}

export interface ImageBackfillOutput {
  off?: true;
  slot: string | null;
  waves: number;
  from: number;
  next: number | null;
  had: number;
  hidden: number;
  tried: number;
  filled: number;
  pages: number;
  failed: number;
  images: { kept: number; refused: number; failedCheck: number };
}

const whole = (n: number | undefined, fallback: number) =>
  n !== undefined && Number.isInteger(n) && n >= 0 ? n : fallback;

export async function backfillImages(
  db: Db,
  opts: ImageBackfillOptions,
): Promise<ImageBackfillOutput> {
  const { settings } = await readSettings(db, opts.now);
  const from = whole(opts.from, 0);
  const output: ImageBackfillOutput = {
    slot: null,
    waves: 0,
    from,
    next: null,
    had: 0,
    hidden: 0,
    tried: 0,
    filled: 0,
    pages: 0,
    failed: 0,
    images: { kept: 0, refused: 0, failedCheck: 0 },
  };
  if (!settings.newsImages) return { ...output, off: true };

  const [latest] = await db
    .select({ slot: wavePoints.slot })
    .from(wavePoints)
    .orderBy(desc(wavePoints.slot))
    .limit(1);
  if (!latest) return output;
  output.slot = latest.slot;
  const board = await db
    .select({ topicId: wavePoints.topicId })
    .from(wavePoints)
    .where(and(eq(wavePoints.slot, latest.slot), isNotNull(wavePoints.rank)))
    .orderBy(asc(wavePoints.rank), asc(wavePoints.topicId));
  output.waves = board.length;
  const rest = board.slice(from).map((w) => w.topicId);
  if (rest.length === 0) return output;

  const options = {
    timeoutMs: settings.fetchTimeoutSeconds * 1000,
    userAgent: userAgent(settings.canonicalOrigin),
    maxBytes: settings.enrichPageMaxKB * 1024,
    maxChars: settings.enrichPageMaxChars,
    fetch: opts.fetch,
  };
  let budget = Math.min(whole(opts.limit, settings.enrichPagesPerRun), settings.enrichPagesPerRun);
  const check = (url: string) =>
    checkImage(url, {
      timeoutMs: options.timeoutMs,
      userAgent: options.userAgent,
      fetch: opts.fetch,
    });

  for (const [index, topicId] of rest.entries()) {
    const list = (
      await db
        .select({
          id: echoes.id,
          groupId: echoes.groupId,
          url: echoes.url,
          imageUrl: echoes.imageUrl,
        })
        .from(echoes)
        .where(and(eq(echoes.topicId, topicId), lte(echoes.firstSlot, latest.slot)))
        .orderBy(asc(echoes.firstSeenAt), asc(echoes.id))
    ).filter((e) => !settings.newsImagesOffGroups.includes(e.groupId));
    if (list.some((e) => e.imageUrl !== null)) {
      output.had++;
      continue;
    }
    const origin = list[0]?.groupId;
    const ordered = [
      ...list.filter((e) => e.groupId === origin),
      ...list.filter((e) => e.groupId !== origin),
    ].slice(0, settings.enrichPagesPerTopic);
    if (ordered.length === 0) continue;
    const [hide] = await db
      .select({ hidden: imageHides.hidden })
      .from(imageHides)
      .where(eq(imageHides.topicId, topicId))
      .orderBy(desc(imageHides.at), desc(imageHides.id))
      .limit(1);
    if (hide?.hidden) {
      output.hidden++;
      continue;
    }
    if (budget <= 0) {
      output.next = from + index;
      break;
    }
    output.tried++;
    for (const echo of ordered) {
      if (budget <= 0) break;
      budget--;
      output.pages++;
      const result = await fetchPage(echo.url, options);
      if (!result.ok) {
        output.failed++;
        continue;
      }
      const before = output.images.kept;
      await keepImage(db, echo.id, result.head, output.images, check);
      if (output.images.kept > before) {
        output.filled++;
        break;
      }
    }
  }
  return output;
}
