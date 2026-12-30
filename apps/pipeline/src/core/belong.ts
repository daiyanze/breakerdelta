import { belongDecision, offIds, slotStart } from "@bd/core";
import { type Db, echoes, topics } from "@bd/db";
import { callsOf, type DriverEcho, type ModelDriver } from "@bd/judge";
import { eq, inArray, sql } from "drizzle-orm";
import { liveTopics } from "./compute.ts";
import { evaluateEvents } from "./events.ts";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";
import { recordCalls } from "./usage.ts";

const DAY_MS = 86_400_000;
const CHUNK = 500;

export interface BelongDeps {
  driver: ModelDriver | null;
  ignoreSourceDates?: boolean;
}

export interface BelongOutput {
  candidates: number;
  checked: number;
  off: number;
  removed: number;
  waiting: number;
  mostlyOff: number;
  failed: number;
  deferred: number;
  skipped?: "off" | "no-model";
}

export type Standing = "new" | "in" | "off";

export async function standings(
  db: Db,
  slot: string,
  ids: readonly string[],
): Promise<Map<string, { id: string; standing: Standing }[]>> {
  const out = new Map<string, { id: string; standing: Standing }[]>();
  for (let i = 0; i < ids.length; i += CHUNK) {
    const rows = await db.values<[string, string, number | null, number | null, number]>(sql`
      SELECT e.topic_id, e.id, c.belongs, c.restored_at,
        e.id IN (SELECT echo_id FROM topic_edits WHERE echo_id IS NOT NULL)
      FROM echoes e
      LEFT JOIN echo_checks c ON c.topic_id = e.topic_id AND c.echo_id = e.id
      WHERE e.topic_id IN (SELECT value FROM json_each(${JSON.stringify(ids.slice(i, i + CHUNK))}))
        AND e.first_slot <= ${slot}
      ORDER BY e.first_seen_at, e.id`);
    for (const [topicId, id, belongs, restoredAt, edited] of rows) {
      const standing: Standing =
        edited === 1 || restoredAt !== null || belongs === 1
          ? "in"
          : belongs === null
            ? "new"
            : "off";
      const list = out.get(topicId);
      if (list) list.push({ id, standing });
      else out.set(topicId, [{ id, standing }]);
    }
  }
  return out;
}

export async function takenOutOf(
  db: Db,
  echoIds: readonly string[],
): Promise<Map<string, Set<string>>> {
  const out = new Map<string, Set<string>>();
  for (let i = 0; i < echoIds.length; i += CHUNK) {
    const rows = await db.values<[string, string]>(sql`SELECT echo_id, topic_id FROM echo_checks
      WHERE echo_id IN (SELECT value FROM json_each(${JSON.stringify(echoIds.slice(i, i + CHUNK))}))
        AND removed_at IS NOT NULL AND restored_at IS NULL`);
    for (const [echoId, topicId] of rows) {
      const set = out.get(echoId);
      if (set) set.add(topicId);
      else out.set(echoId, new Set([topicId]));
    }
  }
  return out;
}

export function belongStep(deps: BelongDeps): Step {
  return {
    name: "belong",
    async run(ctx): Promise<BelongOutput> {
      const { settings } = await readSettings(ctx.db, ctx.now());
      const output: BelongOutput = {
        candidates: 0,
        checked: 0,
        off: 0,
        removed: 0,
        waiting: 0,
        mostlyOff: 0,
        failed: 0,
        deferred: 0,
      };
      await ctx.db.run(sql`DELETE FROM topic_holds WHERE slot = ${ctx.slot}`);
      if (settings.belongMode === "off") return { ...output, skipped: "off" };
      const belong = deps.driver?.belong;
      if (!belong) return { ...output, skipped: "no-model" };
      const apply = settings.belongMode === "apply";

      const since = slotStart(ctx.slot) - settings.calmAfterDays * DAY_MS;
      const live = await liveTopics(ctx.db, ctx.slot, since);
      const isWave = new Set(live.filter((t) => t.state !== "echo").map((t) => t.id));
      const forming = new Set<string>();
      const results = await evaluateEvents(ctx.db, ctx.slot, settings, {
        gateOpen: true,
        ignoreSourceDates: deps.ignoreSourceDates === true,
      });
      const echo = new Set(live.filter((t) => t.state === "echo").map((t) => t.id));
      for (const r of results)
        if ((r.row.state === "resonance" || r.row.state === "wave") && echo.has(r.row.topicId))
          forming.add(r.row.topicId);

      const ids = [...forming, ...isWave];
      const lists = await standings(ctx.db, ctx.slot, ids);
      const of = (id: string, standing: Standing) =>
        (lists.get(id) ?? []).filter((e) => e.standing === standing);
      const work = ids.filter((id) => of(id, "new").length > 0);
      const up = new Set(live.filter((t) => t.state === "up").map((t) => t.id));
      const turn = (id: string) => (forming.has(id) ? 0 : up.has(id) ? 1 : 2);
      work.sort(
        (a, b) =>
          turn(a) - turn(b) || of(b, "new").length - of(a, "new").length || (a < b ? -1 : 1),
      );
      output.candidates = work.length;

      let calls = 0;
      for (const id of work) {
        while (calls < settings.belongPerRun) {
          const fresh = of(id, "new").slice(0, settings.belongEchoes);
          if (fresh.length === 0) break;
          calls++;
          const offered = fresh.map((e) => e.id);
          const known = of(id, "in").slice(0, settings.belongKnown);
          const input = await inputOf(
            ctx.db,
            id,
            offered,
            known.map((e) => e.id),
          );
          let result: Awaited<ReturnType<typeof belong>>;
          try {
            result = await belong(input);
          } catch (err) {
            await recordCalls(ctx, "assign", callsOf(err));
            output.failed++;
            break;
          }
          await recordCalls(ctx, "assign", result.calls);
          const named = offIds(offered, result.value.notThisStory);
          if (named === null) {
            output.failed++;
            break;
          }
          const off = new Set(named);
          const rows = offered.map((e) => ({ id: e, belongs: off.has(e) ? 0 : 1 }));
          await ctx.db.run(sql`INSERT INTO echo_checks
              (topic_id, echo_id, slot, belongs, provider, model, prompt_version, at)
            SELECT ${id}, json_extract(value, '$.id'), ${ctx.slot},
              json_extract(value, '$.belongs'), ${result.provider}, ${result.model},
              ${result.promptVersion}, ${ctx.now()}
            FROM json_each(${JSON.stringify(rows)}) WHERE true
            ON CONFLICT (topic_id, echo_id) DO NOTHING`);
          for (const e of fresh) e.standing = off.has(e.id) ? "off" : "in";
          output.checked += offered.length;
          output.off += off.size;
        }
        if (calls >= settings.belongPerRun && of(id, "new").length > 0) output.deferred++;
      }
      if (!apply) return output;

      const waited = await waitedRuns(ctx.db, ctx.slot, [...forming]);
      const holds: { id: string; reason: "waiting" | "mostly_off" }[] = [];
      const writes = [];
      for (const id of ids) {
        const off = of(id, "off").map((e) => e.id);
        const decision = belongDecision(lists.get(id)?.length ?? 0, off.length);
        if (decision === "remove") {
          const part = JSON.stringify(off);
          output.removed += off.length;
          writes.push(
            ctx.db.run(sql`UPDATE echoes SET topic_id = NULL
              WHERE topic_id = ${id} AND id IN (SELECT value FROM json_each(${part}))`),
            ctx.db.run(sql`UPDATE echo_checks SET removed_at = ${ctx.now()}
              WHERE topic_id = ${id} AND echo_id IN (SELECT value FROM json_each(${part}))`),
          );
        }
        if (!forming.has(id)) continue;
        if (decision === "hold") holds.push({ id, reason: "mostly_off" });
        else if (of(id, "new").length > 0 && (waited.get(id) ?? 0) < settings.belongWaitRuns)
          holds.push({ id, reason: "waiting" });
      }
      output.mostlyOff = holds.filter((h) => h.reason === "mostly_off").length;
      output.waiting = holds.length - output.mostlyOff;
      if (holds.length > 0)
        writes.push(
          ctx.db.run(sql`INSERT INTO topic_holds (slot, topic_id, reason)
            SELECT ${ctx.slot}, json_extract(value, '$.id'), json_extract(value, '$.reason')
            FROM json_each(${JSON.stringify(holds)})`),
        );
      const [first, ...rest] = writes;
      if (first) await ctx.db.batch([first, ...rest]);
      return output;
    },
  };
}

async function waitedRuns(
  db: Db,
  slot: string,
  ids: readonly string[],
): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const rows = await db.values<[string, number]>(sql`
    SELECT h.topic_id, COUNT(*) FROM topic_holds h
    WHERE h.topic_id IN (SELECT value FROM json_each(${JSON.stringify(ids)}))
      AND h.reason = 'waiting' AND h.slot < ${slot}
      AND h.slot > COALESCE(
        (SELECT MAX(c.slot) FROM echo_checks c WHERE c.topic_id = h.topic_id), '')
    GROUP BY h.topic_id`);
  return new Map(rows);
}

async function inputOf(
  db: Db,
  topicId: string,
  offered: readonly string[],
  known: readonly string[],
) {
  const topic = await db
    .select({ name: topics.name })
    .from(topics)
    .where(eq(topics.id, topicId))
    .get();
  const rows = await db
    .select({ id: echoes.id, title: echoes.title, excerpt: echoes.excerpt })
    .from(echoes)
    .where(inArray(echoes.id, [...offered, ...known]));
  const byId = new Map(rows.map((r) => [r.id, r]));
  return {
    name: topic?.name ?? "",
    known: known.flatMap((id) => byId.get(id)?.title ?? []),
    echoes: offered.flatMap((id): DriverEcho[] => {
      const e = byId.get(id);
      if (!e) return [];
      return [e.excerpt ? { id, title: e.title, summary: e.excerpt } : { id, title: e.title }];
    }),
  };
}
