/**
 * A period's report (owner, 2026-12-20, "先出规则汇总版"): each topic's
 * tallest point at the runs of a day, a week or a month, read from
 * `wave_points`, which the retention step keeps for every wave topic. No
 * model text and nothing decided here: heights are the runs' own
 * (invariant 1). A topic merged away counts as the topic it was merged
 * into, and every topic is named as it stands on the board now.
 */
import {
  REPORT_ARCHIVE_SPAN,
  REPORT_RECENT,
  REPORT_SUMMARIES,
  REPORT_WAVES_MAX,
  type Report,
  type ReportArchiveEntry,
  type ReportGuide,
  type ReportKind,
} from "@bd/contracts";
import { slotId, slotStart } from "@bd/core";
import { reportGuides, reportGuideTexts, topics, wavePoints } from "@bd/db";
import { and, asc, desc, eq, gte, lt, lte, sql } from "drizzle-orm";
import type { QueryContext } from "./context.ts";
import { waveImages } from "./images.ts";
import { launchesIn } from "./launches.ts";
import { periodDays, periodOf, shiftPeriod } from "./periods.ts";
import { dayOf, dayStart, instant } from "./time.ts";
import { summaryBodies, survivors, wavesAt } from "./waves.ts";

/** The waves a report lists when the caller names no limit. */
const DEFAULT_LIMIT = 10;

export async function report(
  ctx: QueryContext,
  opts: { kind: ReportKind; period?: string; limit?: number },
): Promise<Report | null> {
  const board = await ctx.board();
  if (board === null) return null;
  const { timeZone } = await ctx.settings();
  const boardAt = slotStart(board);
  const { kind } = opts;
  const period = opts.period ?? periodOf(kind, dayOf(boardAt, timeZone));
  const days = periodDays(kind, period);
  if (days === null) return null;
  const from = dayStart(days.first, timeZone);
  const to = dayStart(days.next, timeZone);
  if (from > boardAt) return null;

  // Every point of a topic up at a run in the period, as of the board.
  const [points, before, after, survivor] = await Promise.all([
    ctx.db
      .select({ id: wavePoints.topicId, slot: wavePoints.slot, height: wavePoints.height })
      .from(wavePoints)
      .where(
        and(
          eq(wavePoints.state, "up"),
          gte(wavePoints.slot, slotId(from, 1)),
          lt(wavePoints.slot, slotId(to, 1)),
          lte(wavePoints.slot, board),
        ),
      )
      .orderBy(asc(wavePoints.slot), asc(wavePoints.topicId)),
    ctx.db
      .select({ slot: sql<string | null>`MAX(${wavePoints.slot})` })
      .from(wavePoints)
      .where(and(eq(wavePoints.state, "up"), lt(wavePoints.slot, slotId(from, 1))))
      .get(),
    ctx.db
      .select({ slot: sql<string | null>`MIN(${wavePoints.slot})` })
      .from(wavePoints)
      .where(
        and(
          eq(wavePoints.state, "up"),
          gte(wavePoints.slot, slotId(to, 1)),
          lte(wavePoints.slot, board),
        ),
      )
      .get(),
    survivors(ctx),
  ]);
  if (points.length === 0) return null;

  // In slot order, so the first run of a peak is the one kept.
  const peaks = new Map<string, { height: number; slot: string }>();
  for (const p of points) {
    const id = survivor.get(p.id) ?? p.id;
    const was = peaks.get(id);
    if (was === undefined || p.height > was.height)
      peaks.set(id, { height: p.height, slot: p.slot });
  }
  const waves = await wavesAt(ctx, board, [...peaks.keys()]);
  const listed = waves
    .map((w) => ({ wave: w, peak: peaks.get(w.id) }))
    .flatMap(({ wave, peak }) => (peak === undefined ? [] : [{ wave, peak }]))
    .sort(
      (a, b) =>
        b.peak.height - a.peak.height ||
        (a.peak.slot < b.peak.slot ? -1 : a.peak.slot > b.peak.slot ? 1 : 0) ||
        (a.wave.slug < b.wave.slug ? -1 : 1),
    );
  if (listed.length === 0) return null;
  const near = (slot: string | null) =>
    slot === null ? null : periodOf(kind, dayOf(slotStart(slot), timeZone));
  const inPeriod = (ms: number) => ms >= from && ms < to;
  const limit = Math.max(0, Math.min(REPORT_WAVES_MAX, Math.floor(opts.limit ?? DEFAULT_LIMIT)));
  const shown = listed.slice(0, limit);
  const full = shown.slice(0, REPORT_SUMMARIES).map(({ wave }) => wave.id);
  const lead = listed[0]?.wave;
  const [bodies, images, recent, guide, archive, launches] = await Promise.all([
    summaryBodies(ctx, board, full),
    waveImages(ctx, board, full),
    earlierPeriods(ctx, kind, from, timeZone),
    guideOf(ctx, kind, period, board, survivor, timeZone),
    archiveOf(ctx, { kind, period, board, survivor, timeZone, lead: lead?.id ?? null }),
    // The period's new launches (新品), ranked as the front page's lane.
    launchesIn(ctx, {
      slot: board,
      since: from,
      until: to,
      waveSlugs: new Map(listed.map(({ wave }) => [wave.id, wave.slug])),
    }),
  ]);
  return {
    kind,
    period,
    from: instant(from, timeZone),
    to: instant(to, timeZone),
    complete: to <= boardAt,
    waveCount: listed.length,
    formedCount: listed.filter(({ wave }) => inPeriod(wave.formedAt)).length,
    waves: shown.map(({ wave, peak }) => ({
      slug: wave.slug,
      headlines: wave.headlines,
      shortTitles: wave.shortTitles,
      sourceHeadline: wave.sourceHeadline,
      peak: peak.height,
      peakAt: instant(slotStart(peak.slot), timeZone),
      formed: inPeriod(wave.formedAt),
      category: wave.category,
      sourceCount: wave.sourceCount,
      echoCount: wave.echoCount,
      summaries: bodies.get(wave.id) ?? [],
      image: images.get(wave.id) ?? null,
    })),
    // The nearest period with a wave up on either side, so neither link leads nowhere.
    earlier: near(before?.slot ?? null),
    later: near(after?.slot ?? null),
    recent,
    archive,
    guide,
    launches,
  };
}

/**
 * The periods near a report's own and the wave that led each (owner,
 * 2026-12-21): the tallest point of every run within `REPORT_ARCHIVE_SPAN`
 * periods on either side, one row a run, gathered into periods. A topic
 * merged away counts as its survivor; the report's own period keeps the
 * report's own lead, so the two never differ on a tie.
 */
async function archiveOf(
  ctx: QueryContext,
  at: {
    kind: ReportKind;
    period: string;
    board: string;
    survivor: ReadonlyMap<string, string>;
    timeZone: string;
    lead: string | null;
  },
): Promise<ReportArchiveEntry[]> {
  const { kind, period, board, survivor, timeZone } = at;
  const span = REPORT_ARCHIVE_SPAN[kind];
  const first = periodDays(kind, shiftPeriod(kind, period, -span));
  const last = periodDays(kind, shiftPeriod(kind, period, span));
  if (first === null || last === null) return [];
  // SQLite gives the bare columns of the row that holds the MAX.
  const tops = await ctx.db
    .select({
      slot: wavePoints.slot,
      id: wavePoints.topicId,
      height: sql<number>`MAX(${wavePoints.height})`,
    })
    .from(wavePoints)
    .where(
      and(
        eq(wavePoints.state, "up"),
        gte(wavePoints.slot, slotId(dayStart(first.first, timeZone), 1)),
        lt(wavePoints.slot, slotId(dayStart(last.next, timeZone), 1)),
        lte(wavePoints.slot, board),
      ),
    )
    .groupBy(wavePoints.slot)
    .orderBy(asc(wavePoints.slot));
  // In slot order, so a period's first run of its tallest point is the one kept.
  const leads = new Map<string, { id: string; height: number }>();
  for (const top of tops) {
    const p = periodOf(kind, dayOf(slotStart(top.slot), timeZone));
    const was = leads.get(p);
    if (was === undefined || top.height > was.height)
      leads.set(p, { id: survivor.get(top.id) ?? top.id, height: top.height });
  }
  const counts = await periodCounts(ctx, { kind, period, span, board, timeZone });
  const own = leads.get(period);
  if (own !== undefined && at.lead !== null) leads.set(period, { ...own, id: at.lead });
  const names = new Map(
    (await wavesAt(ctx, board, [...new Set([...leads.values()].map((l) => l.id))])).map(
      (w) => [w.id, w] as const,
    ),
  );
  return [...leads.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([p, { id, height }]) => {
      const wave = names.get(id);
      return {
        period: p,
        waveCount: counts.get(p) ?? 0,
        peak: height,
        lead:
          wave === undefined
            ? null
            : {
                slug: wave.slug,
                headlines: wave.headlines,
                shortTitles: wave.shortTitles,
                sourceHeadline: wave.sourceHeadline,
              },
      };
    });
}

const SLOT = /^\d{8}T\d{4}$/;
const PERIOD = /^\d{4}-\d{2}(-\d{2})?$/;

/**
 * How many topics were up at a run in each period near `period`: one
 * statement that joins the runs' rows to the periods' bounds (a list of
 * values in its `FROM`; the site's handle takes a `SELECT` only). The bounds
 * are written into the statement, not bound to it (a quarter of days is
 * more values than D1 binds); each is made here from a day and checked
 * against its shape first.
 */
async function periodCounts(
  ctx: QueryContext,
  at: { kind: ReportKind; period: string; span: number; board: string; timeZone: string },
): Promise<Map<string, number>> {
  const bounds: string[] = [];
  for (let i = -at.span; i <= at.span; i++) {
    const p = shiftPeriod(at.kind, at.period, i);
    const days = periodDays(at.kind, p);
    if (days === null) continue;
    const lo = slotId(dayStart(days.first, at.timeZone), 1);
    const hi = slotId(dayStart(days.next, at.timeZone), 1);
    if (!PERIOD.test(p) || !SLOT.test(lo) || !SLOT.test(hi)) continue;
    bounds.push(`('${p}', '${lo}', '${hi}')`);
  }
  if (bounds.length === 0) return new Map();
  const rows = await ctx.db.values<[string, number]>(sql`
    SELECT b.column1, COUNT(DISTINCT w.topic_id)
    FROM (VALUES ${sql.raw(bounds.join(", "))}) AS b
    JOIN wave_points w ON w.slot >= b.column2 AND w.slot < b.column3
    WHERE w.state = 'up' AND w.slot <= ${at.board}
    GROUP BY b.column1`);
  return new Map(rows);
}

/**
 * A period's guide (ADR 0039): its latest published version written at or
 * before the board's run, in the site's languages. Each paragraph names the
 * waves it cites that are still on the site, by slug; a topic merged away
 * counts as the one it was merged into.
 */
async function guideOf(
  ctx: QueryContext,
  kind: ReportKind,
  period: string,
  board: string,
  survivor: ReadonlyMap<string, string>,
  timeZone: string,
): Promise<ReportGuide | null> {
  const row = await ctx.db
    .select({ id: reportGuides.id, at: reportGuides.createdAt, final: reportGuides.final })
    .from(reportGuides)
    .where(
      and(
        eq(reportGuides.kind, kind),
        eq(reportGuides.period, period),
        eq(reportGuides.status, "published"),
        lte(reportGuides.slot, board),
      ),
    )
    .orderBy(desc(reportGuides.version))
    .limit(1)
    .get();
  if (row === undefined) return null;
  const [texts, { languages }] = await Promise.all([
    ctx.db
      .select({
        lang: reportGuideTexts.lang,
        title: reportGuideTexts.title,
        paragraphs: reportGuideTexts.paragraphs,
      })
      .from(reportGuideTexts)
      .where(eq(reportGuideTexts.guideId, row.id)),
    ctx.settings(),
  ]);
  const parsed = texts.flatMap((t) => {
    const lang = languages.find((l) => l === t.lang);
    if (lang === undefined) return [];
    const paragraphs = paragraphsOf(t.paragraphs);
    return paragraphs.length === 0 ? [] : [{ lang, title: t.title, paragraphs }];
  });
  if (parsed.length === 0) return null;
  const cited = [
    ...new Set(
      parsed.flatMap((t) =>
        t.paragraphs.flatMap((p) => p.topics.map((id) => survivor.get(id) ?? id)),
      ),
    ),
  ];
  const slugs = new Map(
    cited.length === 0
      ? []
      : (
          await ctx.db
            .select({ id: topics.id, slug: topics.slug })
            .from(topics)
            .where(
              sql`${topics.id} IN (SELECT value FROM json_each(${JSON.stringify(cited)})) AND ${topics.formedAt} IS NOT NULL`,
            )
        ).map((r) => [r.id, r.slug] as const),
  );
  return {
    // In the order of the site's languages.
    texts: languages.flatMap((lang) => {
      const t = parsed.find((x) => x.lang === lang);
      if (t === undefined) return [];
      return [
        {
          lang,
          title: t.title,
          paragraphs: t.paragraphs.map((p) => ({
            text: p.text,
            waves: [
              ...new Set(
                p.topics.flatMap((id) => {
                  const slug = slugs.get(survivor.get(id) ?? id);
                  return slug === undefined ? [] : [slug];
                }),
              ),
            ],
          })),
        },
      ];
    }),
    at: instant(row.at, timeZone),
    final: row.final,
  };
}

/** A stored guide text's paragraphs; a row that does not read as them has none. */
function paragraphsOf(json: string): { text: string; topics: string[] }[] {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  return value.flatMap((p: unknown) => {
    if (typeof p !== "object" || p === null) return [];
    const { text, topics: ids } = p as { text?: unknown; topics?: unknown };
    if (typeof text !== "string" || text === "") return [];
    return [
      {
        text,
        topics: Array.isArray(ids) ? ids.filter((i): i is string => typeof i === "string") : [],
      },
    ];
  });
}

/**
 * The periods before `from` with a wave up in them, nearest first: one
 * indexed read each, the latest run before the period found so far.
 */
async function earlierPeriods(
  ctx: QueryContext,
  kind: ReportKind,
  from: number,
  timeZone: string,
): Promise<string[]> {
  const out: string[] = [];
  let before = from;
  while (out.length < REPORT_RECENT) {
    const row = await ctx.db
      .select({ slot: sql<string | null>`MAX(${wavePoints.slot})` })
      .from(wavePoints)
      .where(and(eq(wavePoints.state, "up"), lt(wavePoints.slot, slotId(before, 1))))
      .get();
    const slot = row?.slot ?? null;
    if (slot === null) break;
    const period = periodOf(kind, dayOf(slotStart(slot), timeZone));
    const days = periodDays(kind, period);
    if (days === null) break;
    const start = dayStart(days.first, timeZone);
    // A run can only be before the period it was asked to precede.
    if (start >= before) break;
    out.push(period);
    before = start;
  }
  return out;
}
