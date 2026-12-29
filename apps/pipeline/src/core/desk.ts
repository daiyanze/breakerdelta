import { type Db, deskAudit, drizzleOver, sourceGroups } from "@bd/db";
import type {
  Clock,
  Database,
  DeskActions,
  DeskEditor,
  DeskSignInAttempt,
  DeskSignInResult,
  SiteCache,
  SourceGroupChange,
  SourceGroupResult,
} from "@bd/ports";
import { eq, sql } from "drizzle-orm";
import { createDeskDelete, findDeletable } from "./desk-delete.ts";
import {
  findDeskTopics,
  readDeskScans,
  readDeskSummaries,
  readEchoChecks,
  readSourceGroups,
} from "./desk-reads.ts";
import { NO_RETRY, type RetryPorts, retryDeskSlot } from "./desk-retry.ts";
import { changeDeskSettings, readDeskSettings } from "./desk-settings.ts";
import { peekSettings } from "./settings.ts";
import { createSetup, NO_SETUP, type SetupPorts } from "./setup.ts";
import { createSummaryCorrections } from "./summary-corrections.ts";
import { createTopicCorrections } from "./topic-corrections.ts";

const NO_SITE: SiteCache = { purge: async () => ({ purged: 0 }) };

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

async function audit(
  db: Db,
  editor: DeskEditor,
  action: string,
  at: number,
  detail: Record<string, unknown> | null = null,
): Promise<void> {
  await db.insert(deskAudit).values({
    editor: editor.id,
    method: editor.method,
    action,
    detail: detail === null ? null : JSON.stringify(detail),
    at,
  });
}

const lastReset = (where: string) => `(SELECT COALESCE(MAX(id), 0) FROM desk_audit
  WHERE method = 'password' AND action IN ('sign_in', 'sign_in_paused') AND ${where})`;

const ATTEMPT = `INSERT INTO desk_audit (editor, method, action, detail, at)
SELECT ?1, 'password',
  CASE WHEN b.blocked THEN 'sign_in_refused' WHEN ?2 = 1 THEN 'sign_in' ELSE 'sign_in_failed' END,
  CASE WHEN b.blocked THEN json_object('until', b.until) ELSE NULL END,
  ?3
FROM (
  SELECT p.until IS NOT NULL OR f.n >= ?4 AS blocked, COALESCE(p.until, ?3 + ?5) AS until
  FROM
    (SELECT MAX(json_extract(detail, '$.until')) AS until FROM desk_audit
      WHERE method = 'password' AND action = 'sign_in_paused'
        AND json_extract(detail, '$.until') > ?3) AS p,
    (SELECT COUNT(*) AS n FROM desk_audit
      WHERE method = 'password' AND action = 'sign_in_failed' AND at > ?3 - ?5
        AND id > ${lastReset("1 = 1")}) AS f
) AS b
RETURNING id, action, detail`;

const FAILURES = `SELECT COUNT(*) AS n FROM desk_audit
WHERE method = 'password' AND action = 'sign_in_failed' AND at > ?1 - ?2
  AND id <= ?3 AND id > ${lastReset("id < ?3")}`;

const PAUSED_UNTIL = `SELECT MAX(json_extract(detail, '$.until')) AS until FROM desk_audit
WHERE method = 'password' AND action = 'sign_in_paused' AND json_extract(detail, '$.until') > ?1`;

export const PAGE_WRITES = [
  "setSourceGroup",
  "changeSettings",
  "mergeTopics",
  "splitTopic",
  "renameTopic",
  "reassignEcho",
  "restoreEchoes",
  "setTopicImage",
  "setupName",
  "setupSummaries",
  "useDefaultChains",
  "setupSources",
] as const satisfies readonly (keyof DeskActions)[];

function purgingAfterWrites(
  actions: DeskActions,
  site: SiteCache,
  slot: () => string,
): DeskActions {
  const out: Record<string, unknown> = { ...actions };
  for (const name of PAGE_WRITES) {
    const write = actions[name] as (...args: unknown[]) => Promise<unknown>;
    out[name] = async (...args: unknown[]) => {
      try {
        return await write(...args);
      } finally {
        await site.purge({ slot: slot(), topicIds: [] }).catch(() => undefined);
      }
    };
  }
  return out as unknown as DeskActions;
}

export function createDeskActions(
  database: Database,
  clock: Clock,
  site: SiteCache = NO_SITE,
  setup: SetupPorts = NO_SETUP,
  retry: RetryPorts = NO_RETRY,
): DeskActions {
  const db = drizzleOver(database);
  const actions: DeskActions = {
    async signIn(attempt: DeskSignInAttempt): Promise<DeskSignInResult> {
      const now = clock.now();
      const settings = await peekSettings(db);
      const tries = settings.deskSignInTries;
      const window = settings.deskSignInPauseMinutes * MINUTE;
      const row = await database.first<{ id: number; action: string; detail: string | null }>(
        ATTEMPT,
        attempt.editor.id,
        attempt.matched ? 1 : 0,
        now,
        tries,
        window,
      );
      if (row === null) throw new Error("desk sign-in attempt was not recorded");
      if (row.action === "sign_in") {
        return { kind: "ok", sessionUntil: now + settings.deskSessionHours * HOUR };
      }
      if (row.action === "sign_in_refused") {
        const until = Number((JSON.parse(row.detail ?? "{}") as { until?: unknown }).until);
        return { kind: "paused", until };
      }
      const counted = await database.first<{ n: number }>(FAILURES, now, window, row.id);
      const failures = Number(counted?.n ?? 0);
      if (failures >= tries) {
        const until = now + window;
        await audit(db, attempt.editor, "sign_in_paused", now, { until });
        return { kind: "paused", until };
      }
      return { kind: "wrong", triesLeft: tries - failures };
    },
    async signOut(editor: DeskEditor): Promise<void> {
      await audit(db, editor, "sign_out", clock.now());
    },
    async pausedUntil(): Promise<number | null> {
      const row = await database.first<{ until: number | null }>(PAUSED_UNTIL, clock.now());
      return row?.until === null || row?.until === undefined ? null : Number(row.until);
    },
    async setSourceGroup(
      editor: DeskEditor,
      change: SourceGroupChange,
    ): Promise<SourceGroupResult> {
      const set: { enabled?: boolean; minIntervalMinutes?: number } = {};
      if (change.enabled !== undefined) {
        if (typeof change.enabled !== "boolean") return { kind: "invalid" };
        set.enabled = change.enabled;
      }
      if (change.minIntervalMinutes !== undefined) {
        const minutes = change.minIntervalMinutes;
        if (!Number.isSafeInteger(minutes) || minutes < 0) return { kind: "invalid" };
        set.minIntervalMinutes = minutes;
      }
      if (Object.keys(set).length === 0 || typeof change.groupId !== "string") {
        return { kind: "invalid" };
      }
      const where = eq(sourceGroups.id, change.groupId);
      const detail = JSON.stringify({ groupId: change.groupId, ...set });
      await db.batch([
        db.update(sourceGroups).set(set).where(where),
        db.run(sql`INSERT INTO desk_audit (editor, method, action, detail, at)
          SELECT ${editor.id}, ${editor.method}, 'source_group', ${detail}, ${clock.now()}
          FROM source_groups WHERE id = ${change.groupId}`),
      ]);
      const row = await db
        .select({
          enabled: sourceGroups.enabled,
          minIntervalMinutes: sourceGroups.minIntervalMinutes,
        })
        .from(sourceGroups)
        .where(where)
        .get();
      if (!row) return { kind: "unknown" };
      return { kind: "ok", enabled: row.enabled, minIntervalMinutes: row.minIntervalMinutes };
    },
    settings: () => readDeskSettings(db),
    changeSettings: (editor, patch, version) =>
      changeDeskSettings(db, clock.now(), editor, patch, version),
    ...createTopicCorrections(db, clock),
    ...createSummaryCorrections(db, clock, site),
    sourceGroups: () => readSourceGroups(database),
    async findTopics(query) {
      const found = await findDeskTopics(database, query);
      if (found.length === 0) return [];
      const { topics } = await findDeletable(
        db,
        clock.now(),
        { topicIds: found.map((t) => t.id) },
        found.length,
      );
      const ok = new Set(topics.map((t) => t.id));
      return found.map((t) => ({ ...t, deletable: ok.has(t.id) }));
    },
    echoChecks: () => readEchoChecks(database, clock.now()),
    summaries: () => readDeskSummaries(database),
    scans: () => readDeskScans(database, clock.now()),
    retrySlot: (editor, slot) => retryDeskSlot(database, db, clock.now(), editor, slot, retry),
    ...createSetup(database, db, clock, setup),
    ...createDeskDelete(db, clock, site),
  };
  return purgingAfterWrites(actions, site, () => `desk ${new Date(clock.now()).toISOString()}`);
}
