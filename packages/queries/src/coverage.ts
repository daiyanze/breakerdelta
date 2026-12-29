/**
 * The data page's echoes (the read contracts' `coverage`): every echo of a
 * topic that was ever a wave, first seen in the last days up to the latest
 * run, as three facts each: its wave, its fetch group and when it was first
 * seen. One statement; a topic merged away is read as its survivor.
 */
import {
  COVERAGE_DAYS,
  COVERAGE_DAYS_MAX,
  COVERAGE_ECHOES_MAX,
  type Coverage,
} from "@bd/contracts";
import { slotStart } from "@bd/core";
import { sql } from "drizzle-orm";
import type { QueryContext } from "./context.ts";
import { addDays, dayOf, dayRange, instant } from "./time.ts";
import { survivors } from "./waves.ts";

export async function coverage(
  ctx: QueryContext,
  opts: { days?: number } = {},
): Promise<Coverage | null> {
  const board = await ctx.board();
  if (board === null) return null;
  const { timeZone } = await ctx.settings();
  const asked = Math.floor(opts.days ?? COVERAGE_DAYS);
  const days = Math.max(1, Math.min(COVERAGE_DAYS_MAX, Number.isFinite(asked) ? asked : 1));
  const to = dayOf(slotStart(board), timeZone);
  const from = addDays(to, -(days - 1));
  const first = dayRange(from, timeZone).from;
  const last = dayRange(to, timeZone).to;
  // One more than the most, to know whether the span holds more.
  const [rows, survivor] = await Promise.all([
    ctx.db.values<[string, string, number]>(sql`
      SELECT e.topic_id, e.group_id, e.first_seen_at
      FROM echoes e
      WHERE e.topic_id IS NOT NULL AND e.first_seen_at >= ${first} AND e.first_seen_at < ${last}
      ORDER BY e.first_seen_at DESC, e.id DESC
      LIMIT ${COVERAGE_ECHOES_MAX + 1}`),
    survivors(ctx),
  ]);
  const kept = rows.slice(0, COVERAGE_ECHOES_MAX);
  const ids = [...new Set(kept.map(([id]) => survivor.get(id) ?? id))];
  const slugs = await slugsOf(ctx, ids);
  return {
    from,
    to,
    echoes: kept.flatMap(([id, groupId, at]) => {
      const slug = slugs.get(survivor.get(id) ?? id);
      return slug === undefined ? [] : [{ slug, groupId, firstSeenAt: instant(at, timeZone) }];
    }),
    truncated: rows.length > COVERAGE_ECHOES_MAX,
  };
}

/** The most ids one statement names: under D1's limit of bound values. */
const IDS_PER_STATEMENT = 90;

/** The slug of each topic that was ever a wave and is on the site. */
async function slugsOf(ctx: QueryContext, ids: readonly string[]): Promise<Map<string, string>> {
  const groups: string[][] = [];
  for (let i = 0; i < ids.length; i += IDS_PER_STATEMENT) {
    groups.push(ids.slice(i, i + IDS_PER_STATEMENT));
  }
  const found = await Promise.all(
    groups.map((group) =>
      ctx.db.values<[string, string]>(sql`
        SELECT t.id, t.slug FROM topics t
        WHERE t.formed_at IS NOT NULL AND t.merged_into IS NULL
          AND t.id IN (${sql.join(
            group.map((id) => sql`${id}`),
            sql`, `,
          )})`),
    ),
  );
  return new Map(found.flat());
}
