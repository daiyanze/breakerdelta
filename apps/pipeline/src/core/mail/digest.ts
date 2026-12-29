import type { Settings } from "@bd/contracts";
import { type DeliverableEvent, type Delivered, digest, toParams } from "@bd/core";
import { type Db, drizzleOver } from "@bd/db";
import type { Database } from "@bd/ports";
import { sql } from "drizzle-orm";

export interface Carried {
  ids: ReadonlySet<string>;
  slugs: ReadonlySet<string>;
}

const reasonOf = (editionKey: string) => `morning:${editionKey}`;

async function carriedBy(db: Db, reason: string): Promise<Carried | null> {
  const rows = await db.values<[string, string]>(sql`
    SELECT d.event_id, t.slug FROM event_deliveries d JOIN topics t ON t.id = d.event_id
    WHERE d.kind = 'digest' AND d.reason = ${reason}
    ORDER BY d.event_id`);
  if (rows.length === 0) return null;
  return { ids: new Set(rows.map((r) => r[0])), slugs: new Set(rows.map((r) => r[1])) };
}

export async function morningDigest(
  contentDb: Database,
  settings: Settings,
  editionKey: string,
  now: number,
): Promise<Carried> {
  const db = drizzleOver(contentDb);
  const reason = reasonOf(editionKey);
  const decided = await carriedBy(db, reason);
  if (decided !== null) return decided;

  const events = await db.values<
    [string, DeliverableEvent["state"], number, number, number, number]
  >(sql`
    SELECT p.topic_id, p.state, p.early, p.heat, p.revision, p.rising
    FROM event_points p JOIN topics t ON t.id = p.topic_id
    WHERE t.merged_into IS NULL
      AND p.slot = (SELECT MAX(x.slot) FROM event_points x WHERE x.topic_id = p.topic_id
        AND x.slot <= (SELECT MAX(r.slot) FROM runs r WHERE r.status = 'done'))
      AND p.state IN ('wave', 'resonance')
    ORDER BY p.topic_id`);
  const history = await db.values<[string, number, number]>(sql`
    SELECT event_id, revision, at FROM event_deliveries WHERE kind = 'digest'`);
  const chosen = digest(
    events.map(([event, state, early, heat, revision, rising]) => ({
      event,
      state,
      early,
      heat,
      revision,
      rising: rising === 1,
    })),
    history.map(([event, revision, at]): Delivered => ({ event, revision, kind: "digest", at })),
    toParams(settings),
  );
  if (chosen.length === 0) return { ids: new Set(), slugs: new Set() };
  await db.run(sql`INSERT OR IGNORE INTO event_deliveries (event_id, revision, kind, reason, at)
    SELECT json_extract(value, '$.event'), json_extract(value, '$.revision'), 'digest',
      ${reason}, ${now}
    FROM json_each(${JSON.stringify(chosen.map((e) => ({ event: e.event, revision: e.revision })))})`);
  return (await carriedBy(db, reason)) ?? { ids: new Set(), slugs: new Set() };
}
