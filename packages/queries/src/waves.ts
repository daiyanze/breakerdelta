import type { LocalizedText, OriginalText, TopicRef } from "@bd/contracts";
import { change24h, slotId, slotStart } from "@bd/core";
import {
  corrections,
  echoes,
  summaries,
  summaryEvidence,
  summaryTexts,
  topics,
  wavePoints,
} from "@bd/db";
import { and, asc, eq, isNotNull, sql } from "drizzle-orm";
import { among, DAY_MS, inSite, type QueryContext } from "./context.ts";
import { headlineText } from "./headline.ts";

export interface Names {
  headlines: LocalizedText[];
  shortTitles: LocalizedText[];
  sourceHeadline: OriginalText;
}

export interface Wave extends Names {
  id: string;
  slug: string;
  state: "up" | "flat";
  height: number;
  rank: number | null;
  change24h: number | null;
  sourceCount: number;
  echoCount: number;
  formedAt: number;
  wentFlatAt: number | null;
  category: string | null;
}

export const withdrawn = sql<number>`EXISTS (SELECT 1 FROM ${corrections} w
  WHERE w.summary_id = summaries.id AND w.kind = 'withdrawal')`;

export const withheld = (slot: string) => sql<number>`(${withdrawn}
  OR (EXISTS (SELECT 1 FROM ${topics} h WHERE h.id = summaries.topic_id AND h.merged_into IS NULL)
    AND NOT EXISTS (SELECT 1 FROM ${summaryEvidence} v JOIN ${echoes} c ON c.id = v.echo_id
      WHERE v.summary_id = summaries.id AND c.topic_id = summaries.topic_id
        AND c.first_slot <= ${slot})))`;

export const latestVersion = (slot: string) => sql`summaries.status = 'published'
  AND summaries.version = (SELECT MAX(x.version) FROM summaries x
    WHERE x.topic_id = summaries.topic_id AND x.status = 'published' AND x.slot <= ${slot})`;

async function sourceHeadlines(ctx: QueryContext, slot: string, ids: readonly string[]) {
  const rows = await ctx.db.values<[string, string, string]>(sql`
    SELECT topic_id, lang, title FROM (
      SELECT *, row_number() OVER (PARTITION BY topic_id ORDER BY pick, linked, seen, id) AS n FROM (
        SELECT *, (instr(lower(title), 'http://') > 0 OR instr(lower(title), 'https://') > 0
          OR instr(lower(title), 'www.') > 0) AS linked FROM (
        SELECT e.topic_id, 0 AS pick, e.first_seen_at AS seen, e.id, e.lang, e.title
          FROM echoes e WHERE e.topic_id IN ${among(ids)} AND e.first_slot <= ${slot}
        UNION ALL
        SELECT CASE t.kind WHEN 'split' THEN t.topic_id ELSE t.other_topic_id END AS moved_from,
          1, e.first_seen_at, e.id, e.lang, e.title
          FROM topic_edits t JOIN echoes e ON e.id = t.echo_id
          WHERE moved_from IN ${among(ids)}
        UNION ALL
        SELECT s.topic_id, 2, e.first_seen_at, e.id, e.lang, e.title
          FROM summaries s JOIN summary_evidence v ON v.summary_id = s.id
          JOIN echoes e ON e.id = v.echo_id
          WHERE s.topic_id IN ${among(ids)} AND s.slot <= ${slot}
      )) WHERE title <> ''
    ) WHERE n = 1`);
  return new Map(
    rows.map(([id, lang, text]): [string, OriginalText] => [
      id,
      { lang, text: headlineText(text) },
    ]),
  );
}

async function headlines(ctx: QueryContext, slot: string, ids: readonly string[]) {
  const { languages } = await ctx.settings();
  const rows = await ctx.db
    .select({
      topicId: summaries.topicId,
      lang: summaryTexts.lang,
      text: summaryTexts.title,
      withheld: withheld(slot),
    })
    .from(summaries)
    .innerJoin(summaryTexts, eq(summaryTexts.summaryId, summaries.id))
    .where(and(sql`${summaries.topicId} IN ${among(ids)}`, latestVersion(slot)));
  const byTopic = new Map<string, { lang: string; text: string }[]>();
  for (const { topicId, lang, text, withheld } of rows) {
    if (withheld) continue;
    byTopic.set(topicId, [...(byTopic.get(topicId) ?? []), { lang, text }]);
  }
  return new Map([...byTopic].map(([id, texts]) => [id, inSite(texts, languages)]));
}

export async function summaryBodies(
  ctx: QueryContext,
  slot: string,
  ids: readonly string[],
): Promise<Map<string, LocalizedText[]>> {
  if (ids.length === 0) return new Map();
  const { languages } = await ctx.settings();
  const rows = await ctx.db
    .select({
      topicId: summaries.topicId,
      lang: summaryTexts.lang,
      text: summaryTexts.body,
      withheld: withheld(slot),
    })
    .from(summaries)
    .innerJoin(summaryTexts, eq(summaryTexts.summaryId, summaries.id))
    .where(and(sql`${summaries.topicId} IN ${among(ids)}`, latestVersion(slot)));
  const byTopic = new Map<string, { lang: string; text: string }[]>();
  for (const { topicId, lang, text, withheld } of rows) {
    if (withheld || text === "") continue;
    byTopic.set(topicId, [...(byTopic.get(topicId) ?? []), { lang, text }]);
  }
  return new Map([...byTopic].map(([id, texts]) => [id, inSite(texts, languages)]));
}

export async function namesOf(
  ctx: QueryContext,
  slot: string,
  ids: readonly string[],
): Promise<Map<string, Names>> {
  if (ids.length === 0) return new Map();
  const sources = await sourceHeadlines(ctx, slot, ids);
  const models = await headlines(ctx, slot, ids);
  return new Map(
    [...sources].map(([id, sourceHeadline]) => [
      id,
      { headlines: models.get(id) ?? [], shortTitles: [], sourceHeadline },
    ]),
  );
}

export const hasEchoes = sql`wave_points.source_count > 0 AND wave_points.echo_count > 0`;

export async function wavesAt(
  ctx: QueryContext,
  slot: string,
  which: "up" | readonly string[],
): Promise<Wave[]> {
  if (which !== "up" && which.length === 0) return [];
  const cut = slotId(slotStart(slot) - DAY_MS, 1);
  const rows = await ctx.db
    .select({
      id: topics.id,
      slug: topics.slug,
      category: topics.category,
      formedAt: topics.formedAt,
      wentFlatAt: topics.wentFlatAt,
      slot: wavePoints.slot,
      state: wavePoints.state,
      height: wavePoints.height,
      rank: wavePoints.rank,
      sourceCount: wavePoints.sourceCount,
      echoCount: wavePoints.echoCount,
      base: sql<number | null>`(SELECT CASE WHEN b.state = 'up' THEN b.height END
        FROM wave_points b WHERE b.topic_id = topics.id AND b.slot <= ${cut}
        ORDER BY b.slot DESC LIMIT 1)`,
    })
    .from(topics)
    .innerJoin(wavePoints, eq(wavePoints.topicId, topics.id))
    .where(
      and(
        isNotNull(topics.formedAt),
        which === "up"
          ? sql`wave_points.slot = ${slot} AND wave_points.state = 'up'`
          : sql`topics.id IN ${among(which)} AND wave_points.state <> 'echo'
              AND wave_points.slot = (SELECT MAX(p.slot) FROM wave_points p
                WHERE p.topic_id = topics.id AND p.slot <= ${slot})`,
        hasEchoes,
      ),
    )
    .orderBy(...(which === "up" ? [asc(wavePoints.rank)] : []), asc(topics.id));
  const names = await namesOf(
    ctx,
    slot,
    rows.map((r) => r.id),
  );
  const out: Wave[] = [];
  for (const r of rows) {
    const name = names.get(r.id);
    if (name === undefined || r.formedAt === null || r.state === "echo") continue;
    const up = r.state === "up";
    out.push({
      ...name,
      id: r.id,
      slug: r.slug,
      state: r.state,
      height: r.height,
      rank: up ? r.rank : null,
      change24h: up ? change24h(r.height, r.base) : null,
      sourceCount: r.sourceCount,
      echoCount: r.echoCount,
      formedAt: r.formedAt,
      category: r.category,
      wentFlatAt: up ? null : (r.wentFlatAt ?? slotStart(r.slot)),
    });
  }
  return out;
}

export const topicRef = (w: Wave): TopicRef => ({
  slug: w.slug,
  headlines: w.headlines,
  shortTitles: w.shortTitles,
  sourceHeadline: w.sourceHeadline,
  state: w.state,
  height: w.height,
  change24h: w.change24h,
});

export async function survivors(ctx: QueryContext): Promise<Map<string, string>> {
  const rows = await ctx.db
    .select({ id: topics.id, into: topics.mergedInto })
    .from(topics)
    .where(isNotNull(topics.mergedInto));
  const into = new Map(rows.flatMap((r) => (r.into === null ? [] : [[r.id, r.into] as const])));
  const end = (id: string) => {
    const seen = new Set<string>();
    let at = id;
    for (let next = into.get(at); next !== undefined && !seen.has(at); next = into.get(at)) {
      seen.add(at);
      at = next;
    }
    return at;
  };
  return new Map([...into.keys()].map((id) => [id, end(id)]));
}

export interface Peak {
  height: number;
  at: number;
}

export async function peaksOf(
  ctx: QueryContext,
  slot: string,
  ids: readonly string[],
): Promise<Map<string, Peak>> {
  if (ids.length === 0) return new Map();
  const rows = await ctx.db.values<[string, number, string]>(sql`
    SELECT topic_id, height, slot FROM (
      SELECT topic_id, height, slot,
        row_number() OVER (PARTITION BY topic_id ORDER BY height DESC, slot) AS n
      FROM wave_points WHERE topic_id IN ${among(ids)} AND state <> 'echo' AND slot <= ${slot}
    ) WHERE n = 1`);
  return new Map(rows.map(([id, height, at]) => [id, { height, at: slotStart(at) }]));
}
