import { type Settings, SettingsSchema } from "@bd/contracts";
import { type Db, settings, settingsHistory } from "@bd/db";
import { and, desc, eq, gt, sql } from "drizzle-orm";

const ROW = 1;

export interface StoredSettings {
  settings: Settings;
  updatedAt: number;
}

export interface SettingsIssue {
  path: string;
  code: string;
  message: string;
  limit?: number;
}

export class InvalidSettingsError extends Error {
  constructor(readonly issues: SettingsIssue[]) {
    super(
      `invalid settings: ${issues.map((i) => `${i.path || "(root)"}: ${i.message}`).join("; ")}`,
    );
    this.name = "InvalidSettingsError";
  }
}

export class SettingsConflictError extends Error {
  constructor() {
    super("settings changed while this change was being written; read them again");
    this.name = "SettingsConflictError";
  }
}

const ChangeSchema = SettingsSchema.strict();

async function readRow(db: Db) {
  return db
    .select({ json: settings.json, updatedAt: settings.updatedAt })
    .from(settings)
    .where(eq(settings.id, ROW))
    .get();
}

export interface SettingChange {
  key: string;
  from: unknown;
  to: unknown;
}

export function settingChanges(before: Settings, after: Settings): SettingChange[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changes: SettingChange[] = [];
  for (const key of keys) {
    const from = (before as Record<string, unknown>)[key];
    const to = (after as Record<string, unknown>)[key];
    if (JSON.stringify(from) !== JSON.stringify(to)) changes.push({ key, from, to });
  }
  return changes;
}

export interface SettingsEditor {
  id: string;
  method: string;
}

export async function settingsVersion(value: Settings): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(value)),
  );
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function parseStored(json: string): Settings {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error("stored settings are invalid: not JSON");
  }
  const parsed = SettingsSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(
      `stored settings are invalid: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`,
    );
  }
  return parsed.data;
}

export async function readSettings(db: Db, nowMs: number): Promise<StoredSettings> {
  const loaded = await load(db, nowMs);
  return { settings: loaded.settings, updatedAt: loaded.updatedAt };
}

export async function peekSettings(db: Db): Promise<Settings> {
  const row = await readRow(db);
  return row ? parseStored(row.json) : SettingsSchema.parse({});
}

async function load(db: Db, nowMs: number): Promise<StoredSettings & { stored: string }> {
  let row = await readRow(db);
  if (!row) {
    const json = JSON.stringify(SettingsSchema.parse({}));
    await db.batch([
      db.run(sql`INSERT INTO settings_history (json, changed_at)
        SELECT ${json}, ${nowMs} WHERE NOT EXISTS (SELECT 1 FROM settings WHERE id = ${ROW})`),
      db
        .insert(settings)
        .values({ id: ROW, json, updatedAt: nowMs })
        .onConflictDoNothing({ target: settings.id }),
    ]);
    row = await readRow(db);
    if (!row) throw new Error("settings row missing after seeding");
  }
  return { settings: parseStored(row.json), updatedAt: row.updatedAt, stored: row.json };
}

export async function changeSettings(
  db: Db,
  nowMs: number,
  patch: Record<string, unknown>,
  options: { editor?: SettingsEditor; version?: string } = {},
): Promise<StoredSettings & { changes: SettingChange[] }> {
  const editor = options.editor ?? null;
  if (typeof patch !== "object" || patch === null || Array.isArray(patch)) {
    throw new InvalidSettingsError([
      { path: "", code: "invalid_type", message: "expected an object" },
    ]);
  }
  const current = await load(db, nowMs);
  if (
    options.version !== undefined &&
    options.version !== (await settingsVersion(current.settings))
  ) {
    throw new SettingsConflictError();
  }
  const parsed = ChangeSchema.safeParse({ ...current.settings, ...patch });
  if (!parsed.success) {
    throw new InvalidSettingsError(
      parsed.error.issues.flatMap((i): SettingsIssue[] => {
        if (i.code === "unrecognized_keys") {
          return [{ path: "", code: "unknown_key", message: i.message }];
        }
        const bound = i.code === "too_small" ? i.minimum : i.code === "too_big" ? i.maximum : null;
        const issue: SettingsIssue = { path: i.path.join("."), code: i.code, message: i.message };
        if (typeof bound === "number" || typeof bound === "bigint") issue.limit = Number(bound);
        return [issue];
      }),
    );
  }
  const before = current.stored;
  const after = JSON.stringify(parsed.data);
  if (after === JSON.stringify(current.settings)) {
    return { settings: current.settings, updatedAt: current.updatedAt, changes: [] };
  }
  const changes = settingChanges(current.settings, parsed.data);

  const last = await db
    .select({ id: settingsHistory.id })
    .from(settingsHistory)
    .orderBy(desc(settingsHistory.id))
    .limit(1)
    .get();
  const unchanged = sql`EXISTS (SELECT 1 FROM settings WHERE id = ${ROW} AND json = ${before})`;
  const audit =
    editor === null
      ? []
      : [
          db.run(sql`INSERT INTO desk_audit (editor, method, action, detail, at)
            SELECT ${editor.id}, ${editor.method}, 'settings_changed',
              ${JSON.stringify({ keys: changes.map((c) => c.key) })},
              ${nowMs}
            WHERE ${unchanged}`),
        ];
  await db.batch([
    db.run(sql`INSERT INTO settings_history (json, changed_at)
      SELECT ${after}, ${nowMs} WHERE ${unchanged}`),
    ...audit,
    db
      .update(settings)
      .set({ json: after, updatedAt: nowMs })
      .where(sql`${settings.id} = ${ROW} AND ${settings.json} = ${before}`),
  ]);
  const written = await db
    .select({ id: settingsHistory.id })
    .from(settingsHistory)
    .where(
      and(
        gt(settingsHistory.id, last?.id ?? 0),
        eq(settingsHistory.json, after),
        eq(settingsHistory.changedAt, nowMs),
      ),
    )
    .get();
  if (!written) throw new SettingsConflictError();
  return { settings: parsed.data, updatedAt: nowMs, changes };
}
