import { type Language, LanguageSchema, type Launch } from "@bd/contracts";
import { slotStart } from "@bd/core";
import { sql } from "drizzle-orm";
import { among, type QueryContext } from "./context.ts";
import { groupNames } from "./echoes.ts";
import { headlineText } from "./headline.ts";
import { instant } from "./time.ts";

const HOUR_MS = 3_600_000;

export interface LaunchCandidate {
  id: string;
  topicId: string | null;
  groupId: string;
  url: string;
  lang: string;
  title: string;
  firstSeenAt: number;
  heat: number | null;
  reach: number;
}

export function heatPercentiles(cands: readonly LaunchCandidate[]): Map<string, number> {
  const byGroup = new Map<string, number[]>();
  for (const c of cands) {
    if (c.heat === null) continue;
    const list = byGroup.get(c.groupId) ?? [];
    list.push(c.heat);
    byGroup.set(c.groupId, list);
  }
  const out = new Map<string, number>();
  for (const c of cands) {
    const peers = c.heat === null ? undefined : byGroup.get(c.groupId);
    if (c.heat === null || peers === undefined || peers.length < 2) {
      out.set(c.id, 0.5);
      continue;
    }
    const heat = c.heat;
    const below = peers.filter((h) => h < heat).length;
    const same = peers.filter((h) => h === heat).length - 1;
    out.set(c.id, (below + same / 2) / (peers.length - 1));
  }
  return out;
}

export function pickLaunches(
  cands: readonly LaunchCandidate[],
  limits: { shown: number; perGroup: number },
): LaunchCandidate[] {
  if (limits.shown === 0) return [];
  const pct = heatPercentiles(cands);
  const p = (c: LaunchCandidate) => pct.get(c.id) ?? 0.5;
  const sorted = [...cands].sort(
    (a, b) =>
      b.reach - a.reach ||
      p(b) - p(a) ||
      b.firstSeenAt - a.firstSeenAt ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  );
  const topics = new Set<string>();
  const perGroup = new Map<string, number>();
  const out: LaunchCandidate[] = [];
  for (const c of sorted) {
    if (out.length >= limits.shown) break;
    if (c.topicId !== null && topics.has(c.topicId)) continue;
    const n = perGroup.get(c.groupId) ?? 0;
    if (n >= limits.perGroup) continue;
    if (c.topicId !== null) topics.add(c.topicId);
    perGroup.set(c.groupId, n + 1);
    out.push(c);
  }
  return out;
}

export async function launchesAt(
  ctx: QueryContext,
  slot: string,
  waveSlugs: ReadonlyMap<string, string>,
): Promise<Launch[]> {
  const { launchHours } = await ctx.settings();
  return launchesIn(ctx, {
    slot,
    since: slotStart(slot) - launchHours * HOUR_MS,
    until: null,
    waveSlugs,
  });
}

export async function launchesIn(
  ctx: QueryContext,
  at: {
    slot: string;
    since: number;
    until: number | null;
    waveSlugs: ReadonlyMap<string, string>;
  },
): Promise<Launch[]> {
  const { slot, since, until, waveSlugs } = at;
  const { launchGroups, launchShown, launchPerGroup, timeZone } = await ctx.settings();
  if (launchShown === 0 || launchGroups.length === 0) return [];
  const before = until === null ? sql.empty() : sql` AND e.first_seen_at < ${until}`;
  type Row = [string, string | null, string, string, string, string, number, number | null];
  const rows = await ctx.db.values<Row>(sql`
    SELECT e.id, e.topic_id, e.group_id, e.url, e.lang, e.title, e.first_seen_at,
      (SELECT m.heat FROM echo_metrics m WHERE m.echo_id = e.id AND m.slot <= ${slot}
        ORDER BY m.slot DESC LIMIT 1) AS heat
    FROM echoes e
    WHERE e.group_id IN ${among(launchGroups)}
      AND e.first_slot <= ${slot} AND e.first_seen_at >= ${since}${before}
      AND e.title <> '' AND (e.scope IS NULL OR e.scope <> 'block')`);
  if (rows.length === 0) return [];
  const topicIds = [...new Set(rows.flatMap((r) => (r[1] === null ? [] : [r[1]])))];
  const reach = new Map<string, number>();
  if (topicIds.length > 0) {
    const counts = await ctx.db.values<[string, number]>(sql`
      SELECT topic_id, count(DISTINCT group_id) FROM echoes
      WHERE topic_id IN ${among(topicIds)} AND group_id IN ${among(launchGroups)}
        AND first_slot <= ${slot}
      GROUP BY topic_id`);
    for (const [id, n] of counts) reach.set(id, n);
  }
  const cands: LaunchCandidate[] = rows.map(
    ([id, topicId, groupId, url, lang, title, firstSeenAt, heat]) => ({
      id,
      topicId,
      groupId,
      url,
      lang,
      title,
      firstSeenAt,
      heat,
      reach: topicId === null ? 1 : Math.max(1, reach.get(topicId) ?? 1),
    }),
  );
  const nameOf = await groupNames(ctx);
  const picked = pickLaunches(cands, { shown: launchShown, perGroup: launchPerGroup });
  const notes = await notesOf(
    ctx,
    slot,
    picked.map((c) => c.id),
  );
  return picked.map((c) => ({
    id: c.id,
    sourceHeadline: { lang: c.lang, text: headlineText(c.title) },
    url: c.url,
    groupName: nameOf(c.groupId),
    firstSeenAt: instant(c.firstSeenAt, timeZone),
    heat: c.heat,
    launchSources: c.reach,
    waveSlug: c.topicId === null ? null : (waveSlugs.get(c.topicId) ?? null),
    notes: notes.get(c.id) ?? [],
  }));
}

async function notesOf(
  ctx: QueryContext,
  slot: string,
  ids: readonly string[],
): Promise<Map<string, { lang: Language; text: string }[]>> {
  const out = new Map<string, { lang: Language; text: string }[]>();
  if (ids.length === 0) return out;
  const rows = await ctx.db.values<[string, string, string, string]>(sql`
    SELECT echo_id, lang, text, MAX(slot) FROM launch_notes
    WHERE echo_id IN ${among([...ids])} AND slot <= ${slot}
    GROUP BY echo_id, lang
    ORDER BY echo_id, lang`);
  for (const [id, lang, text] of rows) {
    const parsed = LanguageSchema.safeParse(lang);
    if (!parsed.success || text === "") continue;
    const list = out.get(id) ?? [];
    list.push({ lang: parsed.data, text });
    out.set(id, list);
  }
  return out;
}
