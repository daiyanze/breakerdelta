import type { Settings } from "@bd/contracts";
import { mergedTopicStatus } from "@bd/core";
import {
  type Db,
  deskAudit,
  echoes,
  imageHides,
  runSteps,
  settingsHistory,
  topicEdits,
  topics,
  wavePoints,
} from "@bd/db";
import type {
  Clock,
  DeskEditor,
  EchoReassign,
  EchoRestore,
  TopicEditResult,
  TopicImage,
  TopicMerge,
  TopicRename,
  TopicSplit,
} from "@bd/ports";
import { and, desc, eq, lte, sql } from "drizzle-orm";
import { freeSlug, newTopicId } from "./assign.ts";
import { computeStep } from "./compute.ts";
import { parseStored, peekSettings } from "./settings.ts";

type Batch = Parameters<Db["batch"]>[0];
type Write = Batch[number];

const UNKNOWN = { kind: "unknown" } as const;
const INVALID = { kind: "invalid" } as const;

const isId = (v: unknown): v is string => typeof v === "string" && v.length > 0;

interface LiveTopic {
  id: string;
  slug: string;
  name: string;
  state: "echo" | "up" | "flat";
  formedAt: number | null;
  wentFlatAt: number | null;
  imported: boolean;
}

async function liveTopic(db: Db, id: string): Promise<LiveTopic | null> {
  const row = await db
    .select({
      id: topics.id,
      slug: topics.slug,
      name: topics.name,
      state: topics.state,
      formedAt: topics.formedAt,
      wentFlatAt: topics.wentFlatAt,
      mergedInto: topics.mergedInto,
      importedFrom: topics.importedFrom,
    })
    .from(topics)
    .where(eq(topics.id, id))
    .get();
  if (!row || row.mergedInto !== null) return null;
  const { mergedInto: _, importedFrom, ...topic } = row;
  return { ...topic, imported: importedFrom !== null };
}

function auditRow(
  db: Db,
  editor: DeskEditor,
  action: string,
  at: number,
  detail: Record<string, unknown>,
): Write {
  return db.insert(deskAudit).values({
    editor: editor.id,
    method: editor.method,
    action,
    detail: JSON.stringify(detail),
    at,
  });
}

async function send(db: Db, writes: Write[]): Promise<void> {
  const [first, ...rest] = writes;
  if (first) await db.batch([first, ...rest]);
}

async function latestComputed(db: Db): Promise<{ slot: string; settings: Settings } | null> {
  const row = await db
    .select({ slot: runSteps.slot, finishedAt: runSteps.finishedAt })
    .from(runSteps)
    .where(and(eq(runSteps.step, "compute"), eq(runSteps.status, "done")))
    .orderBy(desc(runSteps.slot))
    .limit(1)
    .get();
  if (!row) return null;
  const history = await db
    .select({ json: settingsHistory.json })
    .from(settingsHistory)
    .where(lte(settingsHistory.changedAt, row.finishedAt))
    .orderBy(desc(settingsHistory.changedAt), desc(settingsHistory.id))
    .limit(1)
    .get();
  const settings = history ? parseStored(history.json) : await peekSettings(db);
  return { slot: row.slot, settings };
}

async function recount(
  db: Db,
  run: { slot: string; settings: Settings },
  clock: Clock,
): Promise<void> {
  await computeStep({ settings: run.settings }).run({
    slot: run.slot,
    db,
    now: () => clock.now(),
    outputs: new Map(),
  });
}

export function createTopicCorrections(db: Db, clock: Clock) {
  return {
    async mergeTopics(editor: DeskEditor, change: TopicMerge): Promise<TopicEditResult> {
      if (!isId(change?.from) || !isId(change?.into)) return INVALID;
      if (change.from === change.into) return INVALID;
      const [from, into] = await Promise.all([
        liveTopic(db, change.from),
        liveTopic(db, change.into),
      ]);
      if (!from || !into) return UNKNOWN;
      if (from.imported || into.imported) return INVALID;
      const at = clock.now();
      const run = await latestComputed(db);
      const status = mergedTopicStatus(into, from);
      const moved = await db
        .select({ id: echoes.id })
        .from(echoes)
        .where(eq(echoes.topicId, from.id));
      const writes: Write[] = [
        db.run(sql`INSERT INTO topic_edits (kind, topic_id, other_topic_id, echo_id, detail, editor, at)
          SELECT 'merge', ${into.id}, ${from.id}, id, NULL, ${editor.id}, ${at}
          FROM echoes WHERE topic_id = ${from.id}
          UNION ALL
          SELECT 'merge', ${into.id}, ${from.id}, NULL, NULL, ${editor.id}, ${at}
          WHERE NOT EXISTS (SELECT 1 FROM echoes WHERE topic_id = ${from.id})`),
        db.update(echoes).set({ topicId: into.id }).where(eq(echoes.topicId, from.id)),
        db.run(sql`INSERT INTO echo_checks (topic_id, echo_id, slot, belongs, provider, model,
            prompt_version, at, removed_at)
          SELECT ${into.id}, c.echo_id, c.slot, 0, c.provider, c.model, c.prompt_version, c.at,
            c.removed_at
          FROM echo_checks c JOIN echoes e ON e.id = c.echo_id
          WHERE c.topic_id = ${from.id} AND c.removed_at IS NOT NULL AND c.restored_at IS NULL
            AND e.topic_id IS NOT ${into.id}
          ON CONFLICT (topic_id, echo_id) DO NOTHING`),
        db.update(topics).set({ mergedInto: into.id, mergedAt: at }).where(eq(topics.id, from.id)),
        db.update(topics).set(status).where(eq(topics.id, into.id)),
        db.run(sql`INSERT INTO topic_aliases (topic_id, alias, created_at)
          SELECT ${into.id}, alias, ${at} FROM (
            SELECT ${from.name} AS alias
            UNION SELECT alias FROM topic_aliases WHERE topic_id = ${from.id})
          WHERE alias <> ${into.name}
          ON CONFLICT (topic_id, alias) DO NOTHING`),
        auditRow(db, editor, "topic_merge", at, {
          from: from.id,
          into: into.id,
          echoes: moved.length,
        }),
      ];
      if (run !== null) {
        writes.push(
          db
            .delete(wavePoints)
            .where(and(eq(wavePoints.slot, run.slot), eq(wavePoints.topicId, from.id))),
        );
      }
      await send(db, writes);
      if (run !== null) await recount(db, run, clock);
      return { kind: "ok", topicId: into.id, slug: into.slug };
    },

    async splitTopic(editor: DeskEditor, change: TopicSplit): Promise<TopicEditResult> {
      if (!isId(change?.topicId) || !Array.isArray(change.echoIds)) return INVALID;
      const ids = [...new Set(change.echoIds)];
      if (ids.length === 0 || !ids.every(isId)) return INVALID;
      if (change.name !== undefined && typeof change.name !== "string") return INVALID;
      const topic = await liveTopic(db, change.topicId);
      if (!topic) return UNKNOWN;
      if (topic.imported) return INVALID;
      const held = await db
        .select({ id: echoes.id, title: echoes.title, seen: echoes.firstSeenAt })
        .from(echoes)
        .where(eq(echoes.topicId, topic.id))
        .orderBy(echoes.firstSeenAt, echoes.id);
      const out = held.filter((e) => ids.includes(e.id));
      if (out.length !== ids.length || out.length === held.length) return INVALID;
      const name = change.name?.trim() || out[0]?.title.trim() || topic.name;
      const at = clock.now();
      const id = newTopicId();
      const slug = await freeSlug(db, name, id, new Set());
      const run = await latestComputed(db);
      const list = JSON.stringify(ids);
      await send(db, [
        db.insert(topics).values({ id, slug, name, state: "echo", createdAt: at }),
        db.run(sql`INSERT INTO topic_edits (kind, topic_id, other_topic_id, echo_id, detail, editor, at)
          SELECT 'split', ${topic.id}, ${id}, value, NULL, ${editor.id}, ${at}
          FROM json_each(${list})`),
        db.run(sql`UPDATE echoes SET topic_id = ${id}
          WHERE topic_id = ${topic.id} AND id IN (SELECT value FROM json_each(${list}))`),
        auditRow(db, editor, "topic_split", at, { topicId: topic.id, into: id, echoes: ids }),
      ]);
      if (run !== null) await recount(db, run, clock);
      return { kind: "ok", topicId: id, slug };
    },

    async renameTopic(editor: DeskEditor, change: TopicRename): Promise<TopicEditResult> {
      if (!isId(change?.topicId) || typeof change.name !== "string") return INVALID;
      const name = change.name.trim();
      if (name === "") return INVALID;
      const topic = await liveTopic(db, change.topicId);
      if (!topic) return UNKNOWN;
      if (name === topic.name) return INVALID;
      const at = clock.now();
      await send(db, [
        db.update(topics).set({ name }).where(eq(topics.id, topic.id)),
        db.run(sql`INSERT INTO topic_aliases (topic_id, alias, created_at)
          VALUES (${topic.id}, ${topic.name}, ${at}) ON CONFLICT (topic_id, alias) DO NOTHING`),
        db.insert(topicEdits).values({
          kind: "rename",
          topicId: topic.id,
          detail: JSON.stringify({ from: topic.name, to: name }),
          editor: editor.id,
          at,
        }),
        auditRow(db, editor, "topic_rename", at, { topicId: topic.id }),
      ]);
      return { kind: "ok", topicId: topic.id, slug: topic.slug };
    },

    async setTopicImage(editor: DeskEditor, change: TopicImage): Promise<TopicEditResult> {
      if (!isId(change?.topicId) || typeof change.hidden !== "boolean") return INVALID;
      const topic = await liveTopic(db, change.topicId);
      if (!topic) return UNKNOWN;
      const latest = await db
        .select({ hidden: imageHides.hidden })
        .from(imageHides)
        .where(eq(imageHides.topicId, topic.id))
        .orderBy(desc(imageHides.at), desc(imageHides.id))
        .limit(1)
        .get();
      if ((latest?.hidden ?? false) === change.hidden) return INVALID;
      const at = clock.now();
      await send(db, [
        db.insert(imageHides).values({
          topicId: topic.id,
          hidden: change.hidden,
          editor: editor.id,
          at,
        }),
        auditRow(db, editor, change.hidden ? "topic_image_hide" : "topic_image_show", at, {
          topicId: topic.id,
        }),
      ]);
      return { kind: "ok", topicId: topic.id, slug: topic.slug };
    },

    async reassignEcho(editor: DeskEditor, change: EchoReassign): Promise<TopicEditResult> {
      if (!isId(change?.echoId) || !isId(change?.topicId)) return INVALID;
      const [echo, topic] = await Promise.all([
        db
          .select({ id: echoes.id, topicId: echoes.topicId })
          .from(echoes)
          .where(eq(echoes.id, change.echoId))
          .get(),
        liveTopic(db, change.topicId),
      ]);
      if (!echo || !topic) return UNKNOWN;
      if (echo.topicId === topic.id) return INVALID;
      if (topic.imported) return INVALID;
      if (echo.topicId !== null) {
        const current = await db
          .select({ importedFrom: topics.importedFrom })
          .from(topics)
          .where(eq(topics.id, echo.topicId))
          .get();
        if (current?.importedFrom != null) return INVALID;
      }
      const at = clock.now();
      const run = await latestComputed(db);
      await send(db, [
        db.insert(topicEdits).values({
          kind: "reassign",
          topicId: topic.id,
          otherTopicId: echo.topicId,
          echoId: echo.id,
          editor: editor.id,
          at,
        }),
        db.update(echoes).set({ topicId: topic.id }).where(eq(echoes.id, echo.id)),
        auditRow(db, editor, "topic_reassign", at, {
          echoId: echo.id,
          from: echo.topicId,
          to: topic.id,
        }),
      ]);
      if (run !== null) {
        await recount(db, run, clock);
      }
      return { kind: "ok", topicId: topic.id, slug: topic.slug };
    },

    async restoreEchoes(editor: DeskEditor, change: EchoRestore): Promise<TopicEditResult> {
      if (!isId(change?.topicId) || !Array.isArray(change.echoIds)) return INVALID;
      const ids = [...new Set(change.echoIds)];
      if (ids.length === 0 || !ids.every(isId)) return INVALID;
      const topic = await liveTopic(db, change.topicId);
      if (!topic) return UNKNOWN;
      if (topic.imported) return INVALID;
      const list = JSON.stringify(ids);
      const found = await db.values<[string, string | null]>(sql`
        SELECT e.id, e.topic_id FROM echo_checks c JOIN echoes e ON e.id = c.echo_id
        WHERE c.topic_id = ${topic.id} AND c.belongs = 0 AND c.restored_at IS NULL
          AND c.echo_id IN (SELECT value FROM json_each(${list}))
        ORDER BY e.id`);
      if (found.length === 0) return INVALID;
      const at = clock.now();
      const run = await latestComputed(db);
      const all = JSON.stringify(found.map(([id]) => id));
      const back = JSON.stringify(
        found.filter(([, now]) => now !== topic.id).map(([id, from]) => ({ id, from })),
      );
      await send(db, [
        db.run(sql`UPDATE echo_checks SET restored_at = ${at}, restored_by = ${editor.id}
          WHERE topic_id = ${topic.id} AND echo_id IN (SELECT value FROM json_each(${all}))`),
        db.run(sql`INSERT INTO topic_edits
            (kind, topic_id, other_topic_id, echo_id, detail, editor, at)
          SELECT 'reassign', ${topic.id}, json_extract(value, '$.from'),
            json_extract(value, '$.id'), NULL, ${editor.id}, ${at}
          FROM json_each(${back})`),
        db.run(sql`UPDATE echoes SET topic_id = ${topic.id} WHERE id IN (
          SELECT json_extract(value, '$.id') FROM json_each(${back}))`),
        auditRow(db, editor, "topic_echo_restore", at, {
          topicId: topic.id,
          echoes: found.map(([id]) => id),
        }),
      ]);
      if (run !== null && back !== "[]") await recount(db, run, clock);
      return { kind: "ok", topicId: topic.id, slug: topic.slug };
    },
  };
}
