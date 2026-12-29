import { Database as SQLite } from "bun:sqlite";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { type PoolTopic, shortlist } from "../apps/pipeline/src/core/assign.ts";
import { type Enriched, enrichKey } from "../apps/pipeline/src/core/enrich.ts";
import { modelLanguages } from "../apps/pipeline/src/core/summarize.ts";
import { type Settings, SettingsSchema } from "../packages/contracts/src/index.ts";
import type { DriverEcho } from "../packages/judge/src/index.ts";
import { type AssignCase, parseCase, type SummarizeCase, type Task } from "./eval-cases.ts";

interface EchoRow {
  id: string;
  title: string;
  excerpt: string | null;
}

function driverEcho(e: EchoRow): DriverEcho {
  return e.excerpt
    ? { id: e.id, title: e.title, summary: e.excerpt }
    : { id: e.id, title: e.title };
}

function settingsAt(db: SQLite, at: number): Settings {
  const row =
    (db
      .query("SELECT json FROM settings_history WHERE changed_at <= ? ORDER BY id DESC LIMIT 1")
      .get(at) as { json: string } | null) ??
    (db.query("SELECT json FROM settings WHERE id = 1").get() as { json: string } | null);
  return SettingsSchema.parse(row ? JSON.parse(row.json) : {});
}

function poolAt(db: SQLite, startedAt: number, activityDays: number): PoolTopic[] {
  const since = startedAt - activityDays * 86_400_000;
  const rows = db
    .query(
      `SELECT t.id, t.name, max(t.created_at, coalesce(max(e.first_seen_at), 0)) AS lastActive
       FROM topics t LEFT JOIN echoes e ON e.topic_id = t.id AND e.first_seen_at < ?1
       WHERE t.merged_into IS NULL AND t.created_at < ?1
       GROUP BY t.id HAVING lastActive >= ?2`,
    )
    .all(startedAt, since) as { id: string; name: string; lastActive: number }[];
  const aliases = db.query(
    "SELECT alias FROM topic_aliases WHERE topic_id = ? AND created_at < ? ORDER BY alias",
  );
  return rows.map((r) => ({
    ...r,
    aliases: (aliases.all(r.id, startedAt) as { alias: string }[]).map((a) => a.alias),
  }));
}

export function assignCases(db: SQLite, slot: string, startedAt: number): AssignCase[] {
  const settings = settingsAt(db, startedAt);
  const pending = db
    .query("SELECT id, title, excerpt FROM echoes WHERE first_slot = ? ORDER BY first_seen_at, id")
    .all(slot) as EchoRow[];
  const pool = poolAt(db, startedAt, settings.assignActivityDays);
  const titles = db.query(
    "SELECT title FROM echoes WHERE topic_id = ? AND first_seen_at < ? ORDER BY first_seen_at, id LIMIT ?",
  );
  const out: AssignCase[] = [];
  for (let i = 0; i < pending.length; i += settings.assignBatchSize) {
    const batch = pending.slice(i, i + settings.assignBatchSize);
    const offered = shortlist(
      pool,
      batch.map((e) => e.title),
      settings.assignShortlistSize,
    );
    out.push({
      id: `${slug(slot)}-${String(out.length + 1).padStart(2, "0")}`,
      frozenFrom: slot,
      input: {
        echoes: batch.map(driverEcho),
        topics: offered.map((t) => {
          const own = (
            titles.all(t.id, startedAt, settings.assignTopicTitles) as { title: string }[]
          ).map((r) => r.title);
          return {
            id: t.id,
            name: t.name,
            ...(t.aliases.length > 0 ? { aliases: t.aliases } : {}),
            ...(own.length > 0 ? { titles: own } : {}),
          };
        }),
      },
    });
  }
  return out;
}

export function readPages(
  blobsDir: string,
  slot: string,
  topicId: string,
): Map<string, string> | null {
  const file = join(blobsDir, ...enrichKey(slot, topicId).split("/"));
  if (!existsSync(file)) return null;
  const stored = JSON.parse(readFileSync(file, "utf8")) as Enriched;
  return new Map(stored.pages.map((p) => [p.echoId, p.text]));
}

export interface SummarizeFreeze {
  cases: SummarizeCase[];
  missingPages: string[];
}

export function summarizeCases(
  db: SQLite,
  slot: string,
  startedAt: number,
  blobsDir: string,
): SummarizeFreeze {
  const languages = modelLanguages(settingsAt(db, startedAt).languages);
  const rows = db
    .query(
      `SELECT s.topic_id AS topicId, t.name, max(s.source_text_read) AS withPages
       FROM summaries s JOIN topics t ON t.id = s.topic_id
       WHERE s.slot = ? GROUP BY s.topic_id ORDER BY min(s.created_at), s.topic_id`,
    )
    .all(slot) as { topicId: string; name: string; withPages: number }[];
  const echoes = db.query(
    "SELECT id, title, excerpt FROM echoes WHERE topic_id = ? AND first_slot <= ? ORDER BY first_seen_at, id",
  );
  const out: SummarizeFreeze = { cases: [], missingPages: [] };
  for (const r of rows) {
    const id = `${slug(slot)}-${r.topicId}`;
    const cited = (echoes.all(r.topicId, slot) as EchoRow[]).map(driverEcho);
    if (cited.length === 0) continue;
    if (r.withPages === 1) {
      const pages = readPages(blobsDir, slot, r.topicId);
      if (pages === null || !cited.some((e) => pages.has(e.id))) {
        out.missingPages.push(id);
        continue;
      }
      for (const e of cited) {
        const page = pages.get(e.id);
        if (page) e.page = page;
      }
    }
    out.cases.push({
      id,
      frozenFrom: slot,
      input: { name: r.name, echoes: cited, languages },
    });
  }
  return out;
}

function slug(slot: string): string {
  return slot.replace(/[^A-Za-z0-9._-]+/g, "-");
}

export interface FreezeResult {
  written: string[];
  kept: string[];
  missingPages: string[];
}

export function freeze(
  db: SQLite,
  slot: string,
  out: string,
  blobsDir: string,
  tasks: readonly Task[] = ["assign", "summarize"],
): FreezeResult {
  const run = db.query("SELECT started_at FROM runs WHERE slot = ?").get(slot) as {
    started_at: number;
  } | null;
  if (!run) throw new Error(`no run for slot ${slot}`);
  const result: FreezeResult = { written: [], kept: [], missingPages: [] };
  for (const task of tasks) {
    let cases: (AssignCase | SummarizeCase)[];
    if (task === "assign") cases = assignCases(db, slot, run.started_at);
    else {
      const s = summarizeCases(db, slot, run.started_at, blobsDir);
      cases = s.cases;
      result.missingPages.push(...s.missingPages);
    }
    if (cases.length === 0) continue;
    mkdirSync(join(out, task), { recursive: true });
    for (const c of cases) {
      const { id, ...body } = c;
      parseCase(task, id, body);
      const file = join(out, task, `${id}.json`);
      if (existsSync(file)) {
        result.kept.push(file);
        continue;
      }
      writeFileSync(file, `${JSON.stringify(body, null, 2)}\n`);
      result.written.push(file);
    }
  }
  return result;
}

export function gitTracks(dir: string, git = "git"): boolean {
  let at = resolve(dir);
  while (!existsSync(at) && dirname(at) !== at) at = dirname(at);
  const inside = spawnSync(git, ["-C", at, "rev-parse", "--is-inside-work-tree"], {
    encoding: "utf8",
  });
  if (inside.error || inside.status === null) return true;
  if (inside.status !== 0) return !/not a git repository/i.test(inside.stderr ?? "");
  if (inside.stdout.trim() !== "true") return true;
  const probe = join(resolve(dir), "assign", "case.json");
  const r = spawnSync(git, ["-C", at, "check-ignore", "-q", "--no-index", probe]);
  return r.status !== 0;
}

export interface Io {
  out(line: string): void;
  env: Record<string, string | undefined>;
}

const defaultIo: Io = { out: (line) => console.log(line), env: process.env };

export async function main(argv: readonly string[], io: Io = defaultIo): Promise<number> {
  const { values } = parseArgs({
    args: [...argv],
    options: {
      slot: { type: "string" },
      "data-dir": { type: "string" },
      out: { type: "string" },
      task: { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (values.help || !values.slot) {
    io.out(
      "usage: bun scripts/freeze-cases.ts --slot <slot> [--data-dir <dir>] [--out <dir>] [--task assign|summarize]",
    );
    return values.help ? 0 : 2;
  }
  if (values.task !== undefined && values.task !== "assign" && values.task !== "summarize") {
    io.out("--task must be assign or summarize");
    return 2;
  }
  const dataDir = resolve(values["data-dir"] ?? io.env.BD_DATA_DIR ?? ".bd-data");
  const path = join(dataDir, "content.db");
  const out = resolve(values.out ?? join(dataDir, "eval-cases"));
  if (gitTracks(out)) {
    io.out(
      `${out} is not git-ignored: frozen cases hold fetched text and never go into git; use a folder under .bd-data/`,
    );
    return 2;
  }
  if (!existsSync(path)) {
    io.out(`no database at ${path}`);
    return 2;
  }
  const db = new SQLite(path, { readwrite: true, create: false });
  db.exec("PRAGMA query_only = ON");
  try {
    const r = freeze(
      db,
      values.slot,
      out,
      join(dataDir, "blobs"),
      values.task ? [values.task] : undefined,
    );
    io.out(`wrote ${r.written.length} cases, kept ${r.kept.length} that exist`);
    for (const f of r.written) io.out(`  ${f}`);
    if (r.missingPages.length > 0) {
      io.out(
        `skipped ${r.missingPages.length} summarize cases whose page text is not stored for their echoes (removed after rawRetentionDays?)`,
      );
    }
    return 0;
  } catch (err) {
    io.out(err instanceof Error ? err.message : String(err));
    return 1;
  } finally {
    db.close();
  }
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
