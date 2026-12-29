import {
  type Language,
  LanguageSchema,
  type LocalizedText,
  type Settings,
  SettingsSchema,
  SourceCategorySchema,
  type SourceGroup,
} from "@bd/contracts";
import { type Db, drizzleOver, runSteps, runs, settings } from "@bd/db";
import type { Clock, Database } from "@bd/ports";
import { and, desc, eq, max, type SQL, sql } from "drizzle-orm";

export type SourceFacts = Pick<
  SourceGroup,
  "id" | "name" | "description" | "role" | "category" | "members"
> & {
  memberNames: readonly string[];
  listed: boolean;
  enabled: boolean;
};

export interface SourceRow {
  id: string;
  name: string;
  facts: SourceFacts | null;
}

export interface QueryDeps {
  db: Database;
  clock: Clock;
  writerOutsideSettings: boolean;
}

export type ReadDb = Pick<Db, "select" | "values">;

export interface QueryContext {
  db: ReadDb;
  now: number;
  writerOutsideSettings: boolean;
  settings(): Promise<Settings>;
  summaryWriter(): Promise<boolean>;
  board(): Promise<string | null>;
  sources(): Promise<readonly SourceRow[]>;
}

const isSelect = (text: string) => /^\s*select\b/i.test(text) && !text.includes(";");

export function readOnly(db: Database): Database {
  const refuse = async (): Promise<never> => {
    throw new Error("the site only reads the content database (invariant 7)");
  };
  return {
    all: (text, ...params) => (isSelect(text) ? db.all(text, ...params) : refuse()),
    values: (text, ...params) => (isSelect(text) ? db.values(text, ...params) : refuse()),
    first: (text, ...params) => (isSelect(text) ? db.first(text, ...params) : refuse()),
    run: refuse,
    batch: refuse,
  };
}

const ROW = 1;

async function readSettings(db: ReadDb): Promise<Settings> {
  const row = await db
    .select({ json: settings.json })
    .from(settings)
    .where(eq(settings.id, ROW))
    .get();
  return SettingsSchema.parse(row === undefined ? {} : JSON.parse(row.json));
}

async function latestDone(db: ReadDb): Promise<string | null> {
  const row = await db
    .select({ slot: max(runs.slot) })
    .from(runs)
    .where(eq(runs.status, "done"))
    .get();
  return row?.slot ?? null;
}

async function lastSummarizeHadModel(db: ReadDb): Promise<boolean | null> {
  const row = await db
    .select({ output: runSteps.output })
    .from(runSteps)
    .where(and(eq(runSteps.step, "summarize"), eq(runSteps.status, "done")))
    .orderBy(desc(runSteps.slot))
    .limit(1)
    .get();
  if (row === undefined) return null;
  try {
    const output = JSON.parse(row.output ?? "null") as { skipped?: unknown } | null;
    return output?.skipped !== true;
  } catch {
    return true;
  }
}

const ROLE_OF_LAYER: Readonly<Record<number, SourceGroup["role"]>> = {
  1: "first_hand",
  2: "relaying",
};

const KNOWN: readonly string[] = LanguageSchema.options;

async function readSources(db: ReadDb): Promise<SourceRow[]> {
  type Row = [string, string, number, number, string | null, number | null, string, string];
  const rows = await db.values<Row>(sql`
    SELECT g.id, g.name, g.layer, g.enabled, f.category, f.delisted_at,
      (SELECT json_group_array(json_array(t.lang, t.description)) FROM source_texts t
        WHERE t.group_id = g.id),
      (SELECT json_group_array(m.name) FROM (SELECT name FROM source_members
        WHERE group_id = g.id ORDER BY position) m)
    FROM source_groups g LEFT JOIN source_facts f ON f.group_id = g.id
    ORDER BY g.layer, g.id`);
  return rows.map(([id, name, layer, enabled, category, delistedAt, texts, members]) => {
    const role = ROLE_OF_LAYER[Number(layer)];
    const known = SourceCategorySchema.safeParse(category);
    if (role === undefined || !known.success) return { id, name, facts: null };
    const description = (JSON.parse(texts) as [string, string][])
      .filter(([lang, text]) => KNOWN.includes(lang) && text !== "")
      .sort(([a], [b]) => KNOWN.indexOf(a) - KNOWN.indexOf(b))
      .map(([lang, text]) => ({ lang: lang as Language, text }));
    const stored = JSON.parse(members) as string[];
    const memberNames = stored.length > 0 ? stored : [name];
    const facts: SourceFacts = {
      id,
      name,
      description,
      role,
      category: known.data,
      members: memberNames.length,
      memberNames,
      listed: delistedAt === null,
      enabled: Boolean(enabled),
    };
    return { id, name, facts };
  });
}

export function queryContext(deps: QueryDeps): QueryContext {
  const db: ReadDb = drizzleOver(readOnly(deps.db));
  let stored: Promise<Settings> | undefined;
  let board: Promise<string | null> | undefined;
  let sources: Promise<readonly SourceRow[]> | undefined;
  let writer: Promise<boolean> | undefined;
  const context: QueryContext = {
    db,
    now: deps.clock.now(),
    writerOutsideSettings: deps.writerOutsideSettings,
    settings() {
      stored ??= readSettings(db);
      return stored;
    },
    board() {
      board ??= latestDone(db);
      return board;
    },
    sources() {
      sources ??= readSources(db);
      return sources;
    },
    summaryWriter() {
      writer ??= deps.writerOutsideSettings
        ? Promise.resolve(true)
        : lastSummarizeHadModel(db).then(
            async (had) => had ?? (await context.settings()).summarizeProviders.length > 0,
          );
      return writer;
    },
  };
  return context;
}

export const among = (values: readonly string[]): SQL =>
  sql`(SELECT value FROM json_each(${JSON.stringify(values)}))`;

export function inSite<T extends { lang: string }>(
  texts: readonly T[],
  languages: readonly Language[],
): (T & { lang: Language })[] {
  return languages.flatMap((lang) =>
    texts.filter((t) => t.lang === lang).map((t) => ({ ...t, lang })),
  );
}

export function noteIn(
  texts: readonly { lang: string; text: string }[],
  languages: readonly Language[],
  fallback: LocalizedText[],
): LocalizedText[] {
  for (const list of [languages, LanguageSchema.options]) {
    const found = inSite(texts, list);
    if (found.length > 0) return found.map(({ lang, text }) => ({ lang, text }));
  }
  return fallback;
}

export const DAY_MS = 86_400_000;
