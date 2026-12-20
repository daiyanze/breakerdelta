/**
 * The news image backfill (ADR 0031): read the pages of the waves on the
 * board that have no image yet, by hand, outside a run.
 *
 * A run only collects images as it goes: a new echo keeps its feed's image
 * (`ingest.ts`), and enrich reads the pages of the waves select chose
 * (`enrich.ts`). So right after `newsImages` is turned on, or after any
 * stretch in which images were not collected, the waves already on the
 * board have none. This fills them in, under the same rules as enrich
 * (`keepImage`): robots rules refusing previews clear the echo's image, a
 * valid `og:image` that passes the `HEAD` check is kept, and only the
 * address is stored.
 *
 * 1. **Waves.** The topics ranked in the latest slot with a wave point, in
 *    rank order, from position `from`.
 * 2. **Skipped.** A wave that already has an image the site could show (an
 *    echo with an address, in a group not in `newsImagesOffGroups`), and a
 *    wave whose image the desk has hidden (`image_hides`).
 * 3. **Pages.** For the others, the echoes in the order the site picks an
 *    image from (`waveImages`: the group of the earliest echo first, oldest
 *    first), at most `enrichPagesPerTopic` pages, one after another, until
 *    one gives an image.
 * 4. **Budget.** At most `limit` pages in one call, itself at most
 *    `enrichPagesPerRun`; every address gets its `HEAD` check. When the
 *    budget is spent before the board's end, `next` is the position to
 *    call again from. `scripts/backfill-images.ts` (`bun run images`)
 *    calls until it is null.
 *
 * It does nothing while `newsImages` is off. It writes the image columns of
 * `echoes` only, as enrich does, and it is part of the pipeline (invariant
 * 7). `bun run images --d1` also runs it outside the pipeline's runtime, on
 * the operator's machine against D1, through a handle that refuses any
 * other write (ADR 0042). Fetched content is data (invariant 6): a page's text is read and
 * dropped, and the answer holds the slot, positions and counts, never a
 * URL, a title or a fetch error.
 */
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
  /** The position on the board to start from; 0 is the tallest wave. */
  from?: number | undefined;
  /** Pages to fetch at most in this call; never more than `enrichPagesPerRun`. */
  limit?: number | undefined;
}

/** What one call did. The slot, positions and counts only. */
export interface ImageBackfillOutput {
  /** True while `newsImages` is off: nothing was read. */
  off?: true;
  /** The slot whose board was read; null when there is none yet. */
  slot: string | null;
  /** Waves on that board. */
  waves: number;
  /** Where this call started, and where the next one should; null: the board's end was reached. */
  from: number;
  next: number | null;
  /** Waves passed that already had an image. */
  had: number;
  /** Waves passed with no image whose image the desk has hidden. */
  hidden: number;
  /** Waves whose pages were read, and of those the ones that now have an image. */
  tried: number;
  filled: number;
  /** Pages fetched, and of those the ones that could not be read. */
  pages: number;
  failed: number;
  /** As enrich counts them: addresses kept, pages refusing previews, addresses the check turned down. */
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
    // The topic's latest row decides, as in the query layer (`hiddenImages`).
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
