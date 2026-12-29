import { type Db, sourceFacts, sourceGroups, sourceMembers, sourceTexts } from "@bd/db";
import { sql } from "drizzle-orm";
import type { ListedGroup } from "../sources/launch-groups.ts";
import type { Step } from "./runner.ts";

export interface SourcesOutput {
  listed: number;
  written: string[];
  delisted: string[];
}

const layerOf = (g: ListedGroup) => (g.tier === "first_hand" ? 1 : 2);

export async function syncSources(
  db: Db,
  groups: readonly ListedGroup[],
  nowMs: number,
): Promise<SourcesOutput> {
  const [groupRows, factRows, textRows, memberRows] = await Promise.all([
    db
      .select({ id: sourceGroups.id, name: sourceGroups.name, layer: sourceGroups.layer })
      .from(sourceGroups),
    db
      .select({
        id: sourceFacts.groupId,
        category: sourceFacts.category,
        delistedAt: sourceFacts.delistedAt,
      })
      .from(sourceFacts),
    db
      .select({ id: sourceTexts.groupId, lang: sourceTexts.lang, text: sourceTexts.description })
      .from(sourceTexts),
    db
      .select({
        id: sourceMembers.groupId,
        position: sourceMembers.position,
        name: sourceMembers.name,
      })
      .from(sourceMembers),
  ]);
  const rowOf = new Map(groupRows.map((r) => [r.id, r]));
  const factOf = new Map(factRows.map((r) => [r.id, r]));
  const textOf = new Map(textRows.map((r) => [`${r.id}\n${r.lang}`, r.text]));
  const memberOf = new Map(memberRows.map((r) => [`${r.id}\n${r.position}`, r.name]));

  const writtenIds = new Set<string>();
  const groupsUp: { id: string; name: string; layer: number; interval: number }[] = [];
  const factsUp: { id: string; category: string }[] = [];
  const textsUp: { id: string; lang: string; text: string }[] = [];
  const textsDown: { id: string; lang: string }[] = [];
  const membersUp: { id: string; position: number; name: string }[] = [];
  const membersDown: { id: string; position: number }[] = [];

  const listed = groups.filter((g) => rowOf.get(g.id)?.layer !== 3);
  for (const g of listed) {
    const row = rowOf.get(g.id);
    const layer = layerOf(g);
    if (!row || row.name !== g.name || row.layer !== layer) {
      groupsUp.push({ id: g.id, name: g.name, layer, interval: g.minIntervalMinutes });
      writtenIds.add(g.id);
    }
    const fact = factOf.get(g.id);
    if (!fact || fact.category !== g.category || fact.delistedAt !== null) {
      factsUp.push({ id: g.id, category: g.category });
      writtenIds.add(g.id);
    }
    const langs = new Set<string>();
    for (const [lang, text] of Object.entries(g.description)) {
      langs.add(lang);
      if (textOf.get(`${g.id}\n${lang}`) !== text) {
        textsUp.push({ id: g.id, lang, text });
        writtenIds.add(g.id);
      }
    }
    for (const r of textRows) {
      if (r.id === g.id && !langs.has(r.lang)) {
        textsDown.push({ id: g.id, lang: r.lang });
        writtenIds.add(g.id);
      }
    }
    const names = g.members?.map((m) => m.name) ?? [];
    names.forEach((name, position) => {
      if (memberOf.get(`${g.id}\n${position}`) !== name) {
        membersUp.push({ id: g.id, position, name });
        writtenIds.add(g.id);
      }
    });
    for (const r of memberRows) {
      if (r.id === g.id && r.position >= names.length) {
        membersDown.push({ id: g.id, position: r.position });
        writtenIds.add(g.id);
      }
    }
  }
  const inList = new Set(groups.map((g) => g.id));
  const delisted = factRows
    .filter((f) => f.delistedAt === null && !inList.has(f.id))
    .map((f) => f.id);

  const json = (rows: unknown[]) => JSON.stringify(rows);
  const writes = [
    groupsUp.length > 0 &&
      db.run(sql`INSERT INTO source_groups (id, name, layer, enabled, min_interval_minutes)
        SELECT json_extract(value, '$.id'), json_extract(value, '$.name'),
          json_extract(value, '$.layer'), 1, json_extract(value, '$.interval')
        FROM json_each(${json(groupsUp)}) WHERE true
        ON CONFLICT (id) DO UPDATE SET name = excluded.name, layer = excluded.layer
        WHERE source_groups.layer <> 3
          AND (source_groups.name IS NOT excluded.name OR source_groups.layer IS NOT excluded.layer)`),
    factsUp.length > 0 &&
      db.run(sql`INSERT INTO source_facts (group_id, category, delisted_at)
        SELECT json_extract(value, '$.id'), json_extract(value, '$.category'), NULL
        FROM json_each(${json(factsUp)}) WHERE true
        ON CONFLICT (group_id) DO UPDATE SET category = excluded.category, delisted_at = NULL
        WHERE source_facts.category IS NOT excluded.category
          OR source_facts.delisted_at IS NOT NULL`),
    delisted.length > 0 &&
      db.run(sql`UPDATE source_facts SET delisted_at = ${nowMs}
        WHERE delisted_at IS NULL AND group_id IN (SELECT value FROM json_each(${json(delisted)}))`),
    textsUp.length > 0 &&
      db.run(sql`INSERT INTO source_texts (group_id, lang, description)
        SELECT json_extract(value, '$.id'), json_extract(value, '$.lang'),
          json_extract(value, '$.text')
        FROM json_each(${json(textsUp)}) WHERE true
        ON CONFLICT (group_id, lang) DO UPDATE SET description = excluded.description
        WHERE source_texts.description IS NOT excluded.description`),
    textsDown.length > 0 &&
      db.run(sql`DELETE FROM source_texts WHERE EXISTS (
        SELECT 1 FROM json_each(${json(textsDown)})
        WHERE json_extract(value, '$.id') = source_texts.group_id
          AND json_extract(value, '$.lang') = source_texts.lang)`),
    membersUp.length > 0 &&
      db.run(sql`INSERT INTO source_members (group_id, position, name)
        SELECT json_extract(value, '$.id'), json_extract(value, '$.position'),
          json_extract(value, '$.name')
        FROM json_each(${json(membersUp)}) WHERE true
        ON CONFLICT (group_id, position) DO UPDATE SET name = excluded.name
        WHERE source_members.name IS NOT excluded.name`),
    membersDown.length > 0 &&
      db.run(sql`DELETE FROM source_members WHERE EXISTS (
        SELECT 1 FROM json_each(${json(membersDown)})
        WHERE json_extract(value, '$.id') = source_members.group_id
          AND json_extract(value, '$.position') = source_members.position)`),
  ].filter((w) => w !== false);
  const [first, ...rest] = writes;
  if (first) await db.batch([first, ...rest]);

  return {
    listed: groups.length,
    written: listed.filter((g) => writtenIds.has(g.id)).map((g) => g.id),
    delisted,
  };
}

export function sourcesStep(deps: { groups: readonly ListedGroup[] }): Step {
  return {
    name: "sources",
    run: (ctx) => syncSources(ctx.db, deps.groups, ctx.now()),
  };
}
