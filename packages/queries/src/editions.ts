import {
  EDITION_SUMMARIES,
  type Edition,
  type EditionList,
  PLAUSIBLE_CLOUD_SCRIPT,
  type RankRow,
  SettingsSchema,
  type SiteMeta,
  UMAMI_CLOUD_SCRIPT,
} from "@bd/contracts";
import { slotId, slotStart } from "@bd/core";
import { issues, runs, settingsHistory, wavePoints } from "@bd/db";
import { and, asc, eq, gte, lt, sql } from "drizzle-orm";
import { among, type QueryContext } from "./context.ts";
import { earlySignals } from "./early.ts";
import { eventFactsAt } from "./events.ts";
import { waveImages } from "./images.ts";
import { launchesAt } from "./launches.ts";
import { addDays, clockOf, dayOf, dayRange, instant } from "./time.ts";
import { hasEchoes, namesOf, summaryBodies, type Wave, wavesAt } from "./waves.ts";

export function seaState(formedToday: number): Edition["seaState"] {
  if (formedToday >= 4) return "choppy";
  return formedToday >= 2 ? "moderate" : "calm";
}

export const nextSlotStart = (now: number, intervalMinutes: number) =>
  slotStart(slotId(now, intervalMinutes)) + intervalMinutes * 60_000;

const HOUR_MS = 3_600_000;

const BARS = 3;

async function offeredDays(ctx: QueryContext): Promise<string[]> {
  const { timeZone, editionDays } = await ctx.settings();
  const today = dayOf(ctx.now, timeZone);
  return Array.from({ length: editionDays }, (_, i) => addDays(today, -i));
}

async function runsIn(ctx: QueryContext, from: number, to: number) {
  return ctx.db
    .select({ slot: runs.slot, status: runs.status })
    .from(runs)
    .where(and(gte(runs.slot, slotId(from, 1)), lt(runs.slot, slotId(to, 1))))
    .orderBy(asc(runs.slot));
}

async function trends(ctx: QueryContext, slot: string, ids: readonly string[]) {
  const { trendHours } = await ctx.settings();
  const from = slotId(slotStart(slot) - trendHours * HOUR_MS, 1);
  const last = sql`(SELECT r.slot FROM ${runs} r WHERE r.status = 'done'
    AND r.slot >= ${from} AND r.slot <= ${slot})`;
  const rows = await ctx.db
    .select({ id: wavePoints.topicId, height: wavePoints.height })
    .from(wavePoints)
    .where(
      sql`${wavePoints.slot} IN ${last} AND ${wavePoints.state} <> 'echo'
        AND ${wavePoints.topicId} IN ${among(ids)}`,
    )
    .orderBy(asc(wavePoints.slot));
  const out = new Map<string, number[]>();
  for (const { id, height } of rows) out.set(id, [...(out.get(id) ?? []), height]);
  return out;
}

export async function edition(
  ctx: QueryContext,
  opts: { slot?: string } = {},
): Promise<Edition | null> {
  const slot = opts.slot ?? (await ctx.board());
  if (slot === null) return null;
  const [run, { timeZone }, offered] = await Promise.all([
    ctx.db
      .select({ slot: runs.slot })
      .from(runs)
      .where(and(eq(runs.slot, slot), eq(runs.status, "done")))
      .get(),
    ctx.settings(),
    offeredDays(ctx),
  ]);
  if (run === undefined) return null;

  const at = slotStart(slot);
  const today = dayOf(at, timeZone);
  const older = offered.every((day) => today < day);
  if (older || (opts.slot !== undefined && !offered.includes(today))) return null;
  const time = (ms: number) => instant(ms, timeZone);
  const waves = await wavesAt(ctx, slot, "up");
  const ids = waves.map((w) => w.id);
  const [trend, images, early, launches, facts, bodies] = await Promise.all([
    trends(ctx, slot, ids),
    waveImages(ctx, slot, ids),
    earlySignals(ctx, slot),
    launchesAt(ctx, slot, new Map(waves.map((w) => [w.id, w.slug]))),
    eventFactsAt(ctx, slot, ids),
    summaryBodies(ctx, slot, ids.slice(0, EDITION_SUMMARIES)),
  ]);
  const named = (w: Wave) => ({
    slug: w.slug,
    headlines: w.headlines,
    shortTitles: w.shortTitles,
    sourceHeadline: w.sourceHeadline,
  });
  const ranking: RankRow[] = waves.map((w, i) => ({
    ...named(w),
    rank: w.rank ?? i + 1,
    height: w.height,
    change24h: w.change24h,
    sourceCount: w.sourceCount,
    echoCount: w.echoCount,
    state: w.state,
    formedAt: time(w.formedAt),
    trend: trend.get(w.id) ?? [w.height],
    image: images.get(w.id) ?? null,
    event: facts.get(w.id) ?? null,
    category: w.category,
    summaries: bodies.get(w.id) ?? [],
  }));
  const formed = waves
    .filter((w) => dayOf(w.formedAt, timeZone) === today)
    .sort((a, b) => a.formedAt - b.formedAt || (a.slug < b.slug ? -1 : 1));
  const numbered = await ctx.db
    .select({ number: issues.number })
    .from(issues)
    .where(eq(issues.slot, slot))
    .get();
  return {
    slot,
    startsAt: time(at),
    label: clockOf(at, timeZone),
    issue: numbered?.number ?? null,
    seaState: seaState(formed.length),
    waveCount: ranking.length,
    formedToday: formed.length,
    ranking,
    tideTable: formed.map((w) => ({
      slug: w.slug,
      formedAt: time(w.formedAt),
      height: w.height,
    })),
    early,
    launches,
  };
}

async function barsOf(ctx: QueryContext, slots: readonly string[], day: string) {
  const { timeZone } = await ctx.settings();
  type Row = [string, string, number, number];
  const rows = await ctx.db.values<Row>(sql`
    SELECT wave_points.slot, wave_points.topic_id, wave_points.height, t.formed_at
    FROM wave_points JOIN topics t ON t.id = wave_points.topic_id
    WHERE wave_points.slot IN ${among(slots)} AND wave_points.state = 'up'
      AND t.formed_at IS NOT NULL AND ${hasEchoes}
    ORDER BY wave_points.slot, wave_points.rank, wave_points.topic_id`);
  const out = new Map<
    string,
    { waveCount: number; top: { height: number; formedToday: boolean }[] }
  >();
  const last = [...slots].sort().at(-1);
  if (last === undefined) return out;
  const names = await namesOf(ctx, last, [...new Set(rows.map(([, id]) => id))]);
  for (const [slot, id, height, formedAt] of rows) {
    if (!names.has(id)) continue;
    const bars = out.get(slot) ?? { waveCount: 0, top: [] };
    bars.waveCount++;
    if (bars.top.length < BARS) {
      bars.top.push({ height, formedToday: dayOf(formedAt, timeZone) === day });
    }
    out.set(slot, bars);
  }
  return out;
}

async function slotsIn(ctx: QueryContext, from: number, to: number): Promise<string[]> {
  const current = (await ctx.settings()).runIntervalMinutes;
  const rows = await ctx.db
    .select({
      at: settingsHistory.changedAt,
      interval: sql<unknown>`json_extract(${settingsHistory.json}, '$.runIntervalMinutes')`,
    })
    .from(settingsHistory)
    .where(lt(settingsHistory.changedAt, to))
    .orderBy(asc(settingsHistory.changedAt), asc(settingsHistory.id));
  const stored = rows.flatMap(({ at, interval }) => {
    const read = SettingsSchema.shape.runIntervalMinutes.safeParse(interval ?? undefined);
    return read.success ? [{ at, interval: read.data }] : [];
  });
  const out = new Set<string>();
  const periods = stored.length > 0 ? stored : [{ at: from, interval: current }];
  for (const [i, { at, interval }] of periods.entries()) {
    const step = interval * 60_000;
    const begin = i === 0 ? from : Math.max(from, at);
    const end = Math.min(to, periods[i + 1]?.at ?? to);
    for (let ms = Math.floor(begin / step) * step; ms < end; ms += step) {
      if (ms >= from) out.add(slotId(ms, interval));
    }
  }
  return [...out];
}

export async function editionList(
  ctx: QueryContext,
  opts: { day?: string } = {},
): Promise<EditionList | null> {
  const { timeZone, runIntervalMinutes } = await ctx.settings();
  const today = dayOf(ctx.now, timeZone);
  const days = await offeredDays(ctx);
  const day = opts.day ?? today;
  if (!days.includes(day)) return null;

  const { from } = dayRange(days.at(-1) ?? today, timeZone);
  const nowSlot = slotId(ctx.now, runIntervalMinutes);
  const range = dayRange(day, timeZone);
  const [stored, first, failed, daySlots] = await Promise.all([
    runsIn(ctx, from, dayRange(today, timeZone).to),
    ctx.db
      .select({ slot: sql<string | null>`min(${runs.slot})` })
      .from(runs)
      .get(),
    ctx.db
      .select({ slot: runs.slot })
      .from(runs)
      .where(and(eq(runs.slot, nowSlot), eq(runs.status, "failed")))
      .get(),
    slotsIn(ctx, range.from, range.to),
  ]);
  const done = stored.filter((r) => r.status === "done").map((r) => r.slot);
  const exists = new Set(done.map((s) => dayOf(slotStart(s), timeZone)));
  const oldest = first?.slot ?? nowSlot;

  const slots = new Set(
    stored.map((r) => r.slot).filter((s) => dayOf(slotStart(s), timeZone) === day),
  );
  for (const slot of daySlots) {
    if (slot >= oldest) slots.add(slot);
  }
  const printed = new Set(done);
  const bars = await barsOf(
    ctx,
    [...slots].filter((s) => printed.has(s)),
    day,
  );
  const status = (slot: string) => {
    if (printed.has(slot)) return "printed" as const;
    if (slotStart(slot) > ctx.now || (slot === nowSlot && failed === undefined))
      return "upcoming" as const;
    return "missed" as const;
  };
  return {
    day,
    days: days.map((d) => ({ day: d, exists: exists.has(d) })),
    slots: [...slots].sort().map((slot) => ({
      slot,
      startsAt: instant(slotStart(slot), timeZone),
      label: clockOf(slotStart(slot), timeZone),
      status: status(slot),
      ...(bars.get(slot) ?? { waveCount: 0, top: [] }),
    })),
  };
}

const counting = (on: boolean, id: string): string | null => (on && id !== "" ? id : null);

const PRIVACY_KEYS = [
  "unsubscribedDeleteDays",
  "pendingDeleteHours",
  "mailBouncesToStop",
  "newsImages",
] as const;

async function privacyChangedAt(ctx: QueryContext, timeZone: string): Promise<string | null> {
  const rows = await ctx.db
    .select({
      at: settingsHistory.changedAt,
      days: sql<unknown>`json_extract(${settingsHistory.json}, '$.unsubscribedDeleteDays')`,
      hours: sql<unknown>`json_extract(${settingsHistory.json}, '$.pendingDeleteHours')`,
      bounces: sql<unknown>`json_extract(${settingsHistory.json}, '$.mailBouncesToStop')`,
      images: sql<unknown>`json_extract(${settingsHistory.json}, '$.newsImages')`,
    })
    .from(settingsHistory)
    .orderBy(asc(settingsHistory.changedAt), asc(settingsHistory.id));
  const read = (key: (typeof PRIVACY_KEYS)[number], value: unknown) => {
    const field = SettingsSchema.shape[key];
    const parsed = field.safeParse(value ?? undefined);
    return parsed.success ? parsed.data : field.parse(undefined);
  };
  let before: string | null = null;
  let changed: number | null = null;
  for (const r of rows) {
    const now = [
      read("unsubscribedDeleteDays", r.days),
      read("pendingDeleteHours", r.hours),
      read("mailBouncesToStop", r.bounces),
      read("newsImages", r.images === null ? null : r.images === 1 || r.images === true),
    ].join(",");
    if (before !== null && now !== before) changed = r.at;
    before = now;
  }
  return changed === null ? null : instant(changed, timeZone);
}

export async function siteMeta(ctx: QueryContext): Promise<SiteMeta> {
  const [s, slot, summariesEnabled] = await Promise.all([
    ctx.settings(),
    ctx.board(),
    ctx.summaryWriter(),
  ]);
  const [run, privacyAt] = await Promise.all([
    slot === null
      ? undefined
      : ctx.db.select({ finishedAt: runs.finishedAt }).from(runs).where(eq(runs.slot, slot)).get(),
    privacyChangedAt(ctx, s.timeZone),
  ]);
  const [defaultLanguage] = s.languages;
  if (defaultLanguage === undefined) throw new Error("settings name no language");
  return {
    siteName: s.siteName,
    languages: s.languages,
    defaultLanguage,
    timeZone: s.timeZone,
    lastRunAt: slot === null ? null : instant(run?.finishedAt ?? slotStart(slot), s.timeZone),
    lastSlot: slot,
    nextRunAt: instant(nextSlotStart(ctx.now, s.runIntervalMinutes), s.timeZone),
    runIntervalMinutes: s.runIntervalMinutes,
    unsubscribedDeleteDays: s.unsubscribedDeleteDays,
    pendingDeleteHours: s.pendingDeleteHours,
    mailBouncesToStop: s.mailBouncesToStop,
    privacyChangedAt: privacyAt,
    tideMinWaves: s.tideMinWaves,
    indexShown: s.indexShown,
    indexFillRows: s.indexFillRows,
    newsImages: s.newsImages,
    siteCacheSeconds: s.siteCacheSeconds,
    siteSharedCacheSeconds: s.siteSharedCacheSeconds,
    apiRateLimit: s.apiRateLimit,
    summariesEnabled,
    mail: { enabled: s.mailDelivery !== "off" && s.mailFromAddress !== "" },
    sisterBeats: s.sisterBeats,
    beatsDirectory: s.beatsDirectory,
    docsUrl: s.docsUrl,
    sourceRepository: s.sourceRepository,
    socialX: s.socialX,
    privacyEmail: s.privacyEmail,
    correctionsEmail: s.correctionsEmail,
    canonicalOrigin: s.canonicalOrigin,
    analytics: {
      googleAnalytics: counting(s.googleAnalyticsEnabled, s.googleAnalyticsId),
      umami: counting(s.umamiEnabled, s.umamiWebsiteId),
      plausible: counting(s.plausibleEnabled, s.plausibleDomain),
    },
    counterScripts: {
      umami: s.umamiScriptUrl || UMAMI_CLOUD_SCRIPT,
      plausible: s.plausibleScriptUrl || PLAUSIBLE_CLOUD_SCRIPT,
    },
  };
}
