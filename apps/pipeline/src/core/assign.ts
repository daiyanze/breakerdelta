import { AssignResultSchema, type EchoScope } from "@bd/contracts";
import { type Db, echoes, topicAliases, topics } from "@bd/db";
import { callsOf, type DriverEcho, type DriverTopic, type ModelDriver, words } from "@bd/judge";
import { and, asc, desc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { takenOutOf } from "./belong.ts";
import type { Step, StepContext } from "./runner.ts";
import { readSettings } from "./settings.ts";
import { recordCalls } from "./usage.ts";

export interface AssignDeps {
  driver: ModelDriver | null;
  ignoreSourceDates?: boolean;
}

export interface AssignOutput {
  echoes: number;
  assigned: number;
  newTopics: number;
  rejected: number;
  lopsided?: number;
  failedBatches: number;
  unassigned: number;
  tooOld?: number;
  stopped?: true;
  skipped?: true;
}

export interface PoolTopic {
  id: string;
  name: string;
  aliases: string[];
  lastActive: number;
}

export const MAX_SLUG = 60;

const SCHEME_OR_WWW = /\p{L}[\p{L}\p{N}+.-]*:\/\/|(?:^|[^\p{L}\p{N}])www\./iu;
const DOTTED_WORD = /[\p{L}\p{N}_-]+(?:\.[\p{L}\p{N}_-]+)+/gu;

const CJK = "\\p{scx=Han}\\p{scx=Hiragana}\\p{scx=Katakana}\\p{scx=Hangul}";
const STOP_AS_DOT = new RegExp(`(?<![${CJK}])。(?![${CJK}])(?=[\\p{L}\\p{Nd}])`, "gu");

function plain(text: string): string {
  return text.replace(/．/g, "。").normalize("NFKC").replace(STOP_AS_DOT, ".").toLowerCase();
}

const CJK_HEAD = new RegExp(`^[${CJK}]+(?=[^${CJK}.])`, "u");
const CJK_TAIL = new RegExp(`(?<=[^${CJK}.])[${CJK}]+$`, "u");

function dottedWords(text: string): string[] {
  return Array.from(text.matchAll(DOTTED_WORD), ([w]) =>
    w.replace(CJK_HEAD, "").replace(CJK_TAIL, ""),
  );
}

export function nameCitesNoAddress(name: string, title: string): boolean {
  const n = plain(name);
  if (SCHEME_OR_WWW.test(n)) return false;
  const inTitle = new Set(dottedWords(plain(title)));
  for (const word of dottedWords(n)) {
    const last = word.slice(word.lastIndexOf(".") + 1);
    if (last.length >= 2 && /\p{L}/u.test(last) && !inTitle.has(word)) return false;
  }
  return true;
}

const MARKUP = [
  /<[\p{L}/!?]/u,
  /&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/iu,
  /\]\s*\(/u,
  /^\s*\[[^\]\n]*\]\s*:/mu,
  /(?:^|[^\p{L}\p{N}+.-])(?:javascript|vbscript|data|mailto|tel|sms|file|blob|about|intent|ftp|wss?):(?! )/iu,
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/u,
];

export function writesNoMarkup(text: string): boolean {
  const n = text.normalize("NFKC");
  return !MARKUP.some((re) => re.test(n));
}

export function shortlist(
  pool: readonly PoolTopic[],
  titles: readonly string[],
  size: number,
): PoolTopic[] {
  const batch = new Set(titles.flatMap((t) => [...words(t)]));
  const scored = pool.map((topic) => {
    const own = new Set([topic.name, ...topic.aliases].flatMap((n) => [...words(n)]));
    let score = 0;
    for (const w of own) if (batch.has(w)) score++;
    return { topic, score };
  });
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.topic.lastActive - a.topic.lastActive ||
      (a.topic.id < b.topic.id ? -1 : a.topic.id > b.topic.id ? 1 : 0),
  );
  return scored.slice(0, size).map((s) => s.topic);
}

export type Placement =
  | { topicId: string; scope?: EchoScope }
  | { newTopic: string; category?: string; scope?: EchoScope };

export function validateAssignments(
  batch: readonly { id: string; title: string }[],
  shortlistIds: readonly string[],
  answer: unknown,
  categories: readonly string[] = [],
  minNameWords = 0,
): { placements: Map<string, Placement>; rejected: number } {
  const parsed = AssignResultSchema.safeParse(answer);
  if (!parsed.success) return { placements: new Map(), rejected: batch.length };
  const titles = new Map(batch.map((e) => [e.id, e.title]));
  const offered = new Set(shortlistIds);
  const allowed = new Set(categories);
  const named = new Map<string, number>();
  for (const a of parsed.data.assignments) named.set(a.echoId, (named.get(a.echoId) ?? 0) + 1);
  const shortest = new Map<string, number>();
  for (const a of parsed.data.assignments) {
    const title = titles.get(a.echoId);
    if (title === undefined || !("newTopic" in a)) continue;
    const name = a.newTopic.name.trim();
    const count = nameWords(title.trim());
    shortest.set(name, Math.min(shortest.get(name) ?? count, count));
  }
  const placements = new Map<string, Placement>();
  let rejected = 0;
  for (const a of parsed.data.assignments) {
    if (!titles.has(a.echoId) || named.get(a.echoId) !== 1) {
      rejected++;
      continue;
    }
    const scope = a.scope !== undefined ? { scope: a.scope } : {};
    if ("topicId" in a) {
      if (offered.has(a.topicId)) placements.set(a.echoId, { topicId: a.topicId, ...scope });
      else rejected++;
      continue;
    }
    const name = a.newTopic.name.trim();
    const category = a.newTopic.category?.trim();
    const kept = category !== undefined && allowed.has(category) ? { category } : {};
    if (
      name &&
      nameWords(name) >= Math.min(minNameWords, shortest.get(name) ?? 0) &&
      nameCitesNoAddress(name, titles.get(a.echoId) ?? "") &&
      writesNoMarkup(name)
    )
      placements.set(a.echoId, { newTopic: name, ...kept, ...scope });
    else rejected++;
  }
  return { placements, rejected };
}

const CJK_CHAR = new RegExp(`[${CJK}]`, "u");

function nameWords(name: string): number {
  return CJK_CHAR.test(name) ? Number.POSITIVE_INFINITY : name.split(/\s+/).length;
}

export function lopsidedGroups(
  placements: ReadonlyMap<string, Placement>,
  titles: ReadonlyMap<string, string>,
  known: ReadonlyMap<string, readonly string[]>,
  min: number,
): Set<string> {
  const out = new Set<string>();
  if (min <= 0) return out;
  const groups = new Map<string, { texts: readonly string[]; echoIds: string[] }>();
  for (const [echoId, p] of placements) {
    const key = "topicId" in p ? `t:${p.topicId}` : `n:${p.newTopic}`;
    const group = groups.get(key) ?? {
      texts: "topicId" in p ? (known.get(p.topicId) ?? []) : [p.newTopic],
      echoIds: [],
    };
    group.echoIds.push(echoId);
    groups.set(key, group);
  }
  for (const { texts, echoIds } of groups.values()) {
    if (echoIds.length < min) continue;
    const own = new Set(texts.flatMap((t) => [...words(t)]));
    const hasCjk = [...own].some((w) => CJK_CHAR.test(w));
    const hasOther = [...own].some((w) => !CJK_CHAR.test(w));
    let compared = 0;
    let unrelated = 0;
    for (const id of echoIds) {
      const title = titles.get(id) ?? "";
      if ([...words(title)].some((w) => own.has(w))) {
        compared++;
      } else if (CJK_CHAR.test(title) ? hasCjk : hasOther) {
        compared++;
        unrelated++;
      }
    }
    if (unrelated * 2 > compared) for (const id of echoIds) out.add(id);
  }
  return out;
}

export function slugBase(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, MAX_SLUG)
    .replace(/^-+|-+$/g, "");
}

export function newTopicId(): string {
  return `t${crypto.randomUUID().replaceAll("-", "").slice(0, 24)}`;
}

async function loadPool(db: Db, since: number): Promise<PoolTopic[]> {
  const lastActive = sql<number>`max(${topics.createdAt}, coalesce(max(${echoes.firstSeenAt}), 0))`;
  const rows = await db
    .select({ id: topics.id, name: topics.name, lastActive })
    .from(topics)
    .leftJoin(echoes, eq(echoes.topicId, topics.id))
    .where(and(isNull(topics.mergedInto), isNull(topics.importedFrom)))
    .groupBy(topics.id)
    .having(sql`${lastActive} >= ${since}`);
  if (rows.length === 0) return [];
  const aliases = await db
    .select({ topicId: topicAliases.topicId, alias: topicAliases.alias })
    .from(topicAliases)
    .where(
      sql`${topicAliases.topicId} IN (SELECT value FROM json_each(${JSON.stringify(rows.map((r) => r.id))}))`,
    );
  const byTopic = new Map<string, string[]>();
  for (const a of aliases) byTopic.set(a.topicId, [...(byTopic.get(a.topicId) ?? []), a.alias]);
  return rows.map((r) => ({ ...r, aliases: (byTopic.get(r.id) ?? []).sort() }));
}

async function topicTitles(db: Db, ids: readonly string[]): Promise<Map<string, string[]>> {
  const out = new Map<string, string[]>();
  if (ids.length === 0) return out;
  const rows = await db
    .select({ topicId: echoes.topicId, title: echoes.title })
    .from(echoes)
    .where(sql`${echoes.topicId} IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`)
    .orderBy(asc(echoes.firstSeenAt), asc(echoes.id));
  for (const { topicId, title } of rows) {
    if (topicId === null) continue;
    const list = out.get(topicId);
    if (list) list.push(title);
    else out.set(topicId, [title]);
  }
  return out;
}

export async function freeSlug(
  db: Db,
  name: string,
  id: string,
  taken: Set<string>,
): Promise<string> {
  const base = slugBase(name) || id;
  const rows = await db
    .select({ slug: topics.slug })
    .from(topics)
    .where(
      sql`${topics.slug} = ${base} OR (${topics.slug} >= ${`${base}-`} AND ${topics.slug} < ${`${base}.`})`,
    );
  for (const r of rows) taken.add(r.slug);
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  taken.add(slug);
  return slug;
}

export function assignStep(deps: AssignDeps): Step {
  return {
    name: "assign",
    async run(ctx: StepContext): Promise<AssignOutput> {
      const nowMs = ctx.now();
      const { settings } = await readSettings(ctx.db, nowMs);
      const born = deps.ignoreSourceDates
        ? sql<number>`${echoes.firstSeenAt}`
        : sql<number>`min(coalesce(${echoes.publishedAt}, ${echoes.firstSeenAt}), ${echoes.firstSeenAt})`;
      const cutoff = nowMs - settings.assignMaxAgeHours * 3_600_000;
      const unplaced = await ctx.db
        .select({ id: echoes.id, title: echoes.title, excerpt: echoes.excerpt })
        .from(echoes)
        .where(and(isNull(echoes.topicId), gte(born, cutoff)))
        .orderBy(desc(born), asc(echoes.id));
      const [old] = await ctx.db
        .select({ n: sql<number>`count(*)` })
        .from(echoes)
        .where(and(isNull(echoes.topicId), lt(born, cutoff)));
      const tooOld = old?.n ?? 0;
      const pool = await loadPool(ctx.db, nowMs - settings.assignActivityDays * 86_400_000);
      const takenSlugs = new Set<string>();
      const driver = deps.driver;

      const output: AssignOutput = {
        echoes: unplaced.length,
        assigned: 0,
        newTopics: 0,
        rejected: 0,
        failedBatches: 0,
        unassigned: unplaced.length,
        ...(tooOld > 0 ? { tooOld } : {}),
      };
      if (driver === null) return { ...output, skipped: true };

      const takenOut = await takenOutOf(
        ctx.db,
        unplaced.map((e) => e.id),
      );
      const placed = new Set<string>();

      const write = async (placements: Map<string, Placement>, offered: readonly PoolTopic[]) => {
        const created = new Map<
          string,
          { id: string; slug: string; name: string; category: string | null }
        >();
        const rows: { echoId: string; topicId: string; scope: EchoScope | null }[] = [];
        for (const [echoId, p] of placements) {
          const scope = p.scope ?? null;
          if ("topicId" in p) {
            rows.push({ echoId, topicId: p.topicId, scope });
            continue;
          }
          let topic = created.get(p.newTopic);
          if (!topic) {
            const id = newTopicId();
            topic = {
              id,
              name: p.newTopic,
              slug: await freeSlug(ctx.db, p.newTopic, id, takenSlugs),
              category: p.category ?? null,
            };
            created.set(p.newTopic, topic);
          } else if (topic.category === null && p.category !== undefined) {
            topic.category = p.category;
          }
          rows.push({ echoId, topicId: topic.id, scope });
        }
        const newTopics = [...created.values()];
        const update = ctx.db.run(sql`UPDATE echoes SET (topic_id, scope) = (
            SELECT json_extract(value, '$.topicId'), json_extract(value, '$.scope')
            FROM json_each(${JSON.stringify(rows)})
            WHERE json_extract(value, '$.echoId') = echoes.id)
          WHERE topic_id IS NULL AND id IN (
            SELECT json_extract(value, '$.echoId') FROM json_each(${JSON.stringify(rows)}))`);
        if (newTopics.length > 0) {
          await ctx.db.batch([
            ctx.db.run(sql`INSERT INTO topics (id, slug, name, state, created_at, category)
              SELECT json_extract(value, '$.id'), json_extract(value, '$.slug'),
                json_extract(value, '$.name'), 'echo', ${nowMs}, json_extract(value, '$.category')
              FROM json_each(${JSON.stringify(newTopics)})`),
            update,
          ]);
        } else {
          await ctx.db.batch([update]);
        }
        for (const r of rows) placed.add(r.echoId);
        output.assigned += rows.length;
        output.unassigned -= rows.length;
        output.newTopics += newTopics.length;
        for (const t of newTopics)
          pool.push({ id: t.id, name: t.name, aliases: [], lastActive: nowMs });
        for (const t of offered) if (rows.some((r) => r.topicId === t.id)) t.lastActive = nowMs;
      };

      const inputOf = (
        batch: typeof unplaced,
        offered: readonly PoolTopic[],
        titlesOf: ReadonlyMap<string, string[]>,
      ) => ({
        echoes: batch.map(
          (e): DriverEcho =>
            e.excerpt
              ? { id: e.id, title: e.title, summary: e.excerpt }
              : { id: e.id, title: e.title },
        ),
        topics: offered.map((t): DriverTopic => {
          const titles = (titlesOf.get(t.id) ?? []).slice(0, settings.assignTopicTitles);
          return {
            id: t.id,
            name: t.name,
            ...(t.aliases.length > 0 ? { aliases: t.aliases } : {}),
            ...(titles.length > 0 ? { titles } : {}),
          };
        }),
        ...(settings.topicCategories.length > 0
          ? { categories: [...settings.topicCategories] }
          : {}),
      });

      const accept = (
        batch: typeof unplaced,
        offeredIds: readonly string[],
        answer: unknown,
        titlesOf: ReadonlyMap<string, string[]>,
      ) => {
        const { placements, rejected } = validateAssignments(
          batch,
          offeredIds,
          answer,
          settings.topicCategories,
          settings.assignNameMinWords,
        );
        let refused = 0;
        for (const [id, p] of placements)
          if ("topicId" in p && takenOut.get(id)?.has(p.topicId)) {
            placements.delete(id);
            refused++;
          }
        const known = new Map(
          pool.map((t) => [t.id, [t.name, ...t.aliases, ...(titlesOf.get(t.id) ?? [])]]),
        );
        const lopsided = lopsidedGroups(
          placements,
          new Map(batch.map((e) => [e.id, e.title])),
          known,
          settings.assignLopsidedMin,
        );
        for (const id of lopsided) placements.delete(id);
        if (lopsided.size > 0) output.lopsided = (output.lopsided ?? 0) + lopsided.size;
        return { placements, rejected: rejected + lopsided.size + refused };
      };

      let failedInARow = 0;
      for (let i = 0; i < unplaced.length; i += settings.assignBatchSize) {
        if (failedInARow >= settings.assignStopAfterFailures) {
          output.stopped = true;
          break;
        }
        const batch = unplaced.slice(i, i + settings.assignBatchSize);
        const offered = shortlist(
          pool,
          batch.map((e) => e.title),
          settings.assignShortlistSize,
        );
        const titlesOf = await topicTitles(
          ctx.db,
          offered.map((t) => t.id),
        );
        let result: Awaited<ReturnType<ModelDriver["assign"]>>;
        try {
          result = await driver.assign(inputOf(batch, offered, titlesOf));
        } catch (err) {
          await recordCalls(ctx, "assign", callsOf(err));
          output.failedBatches++;
          failedInARow++;
          continue;
        }
        failedInARow = 0;
        await recordCalls(ctx, "assign", result.calls);
        const answer: unknown = result.value;
        const { placements, rejected } = accept(
          batch,
          offered.map((t) => t.id),
          answer,
          titlesOf,
        );
        output.rejected += rejected;
        if (placements.size === 0) continue;
        await write(placements, offered);
      }
      return output;
    },
  };
}
