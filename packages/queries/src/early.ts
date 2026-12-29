/**
 * Early signals as of one run (#677; ADR 0038, section 7): radar's
 * resonances (`resonancesAt`), highest early score first, at most
 * `earlyShown`, each with its event facts. `score` is its latest attention
 * round (`topic_attention`; 0 with none, when the gate is off).
 *
 * An early signal is unconfirmed: it has no summary and shows no model
 * text. It is named by one of its own echoes' titles and links to that
 * echo's URL, both from the stored row (invariant 2).
 */
import type { EarlySignal } from "@bd/contracts";
import { roundScore } from "@bd/core";
import { sql } from "drizzle-orm";
import { among, type QueryContext } from "./context.ts";
import { groupNames } from "./echoes.ts";
import { resonancesAt } from "./events.ts";
import { headlineText } from "./headline.ts";
import { instant } from "./time.ts";

export async function earlySignals(ctx: QueryContext, slot: string): Promise<EarlySignal[]> {
  const { earlyShown, timeZone } = await ctx.settings();
  const passed = await resonancesAt(ctx, slot, earlyShown);
  if (passed.length === 0) return [];
  const ids = passed.map((r) => r.id);
  // Each topic's latest round by this run: its rows of the highest slot.
  const votes = await ctx.db.values<[string, number]>(sql`
    SELECT a.topic_id, a.score FROM topic_attention a
    WHERE a.slot = (SELECT MAX(b.slot) FROM topic_attention b
        WHERE b.topic_id = a.topic_id AND b.slot <= ${slot})
      AND a.topic_id IN ${among(ids)}
    ORDER BY a.topic_id, a.vote`);
  const rounds = new Map<string, number[]>();
  for (const [id, score] of votes) rounds.set(id, [...(rounds.get(id) ?? []), score]);

  // Each topic's echoes by this run: how many, the first sighting, and
  // the echo that names it. A title with a link in it names it last, as
  // for a wave's own headline (`sourceHeadlines` in waves.ts).
  type Row = [string, number, number, string, string, string, string];
  const rows = await ctx.db.values<Row>(sql`
    SELECT topic_id, n, first, group_id, url, lang, title FROM (
      SELECT e.topic_id, e.id, e.group_id, e.url, e.lang, e.title,
        count(*) OVER (PARTITION BY e.topic_id) AS n,
        min(e.first_seen_at) OVER (PARTITION BY e.topic_id) AS first,
        row_number() OVER (PARTITION BY e.topic_id ORDER BY e.title = '',
          (instr(lower(e.title), 'http://') > 0 OR instr(lower(e.title), 'https://') > 0
            OR instr(lower(e.title), 'www.') > 0),
          e.first_seen_at, e.id) AS k
      FROM echoes e WHERE e.topic_id IN ${among(ids)} AND e.first_slot <= ${slot}
    ) WHERE k = 1 AND title <> ''`);
  const nameOf = await groupNames(ctx);
  const byId = new Map(rows.map((r) => [r[0], r]));
  const out: EarlySignal[] = [];
  for (const r of passed) {
    const row = byId.get(r.id);
    if (row === undefined) continue;
    const [, n, first, groupId, url, lang, title] = row;
    out.push({
      id: r.id,
      sourceHeadline: { lang, text: headlineText(title) },
      url,
      groupName: nameOf(groupId),
      firstSeenAt: instant(first, timeZone),
      sourceCount: Math.max(1, r.participants),
      echoCount: n,
      score: roundScore(rounds.get(r.id) ?? []) ?? 0,
      event: r.facts,
    });
  }
  return out;
}
