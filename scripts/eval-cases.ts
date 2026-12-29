/**
 * The eval case format (#50). One case is one JSON file under
 * `<dir>/<task>/<id>.json`, the input of one model call exactly as the
 * pipeline's step builds it (`AssignInput`, `SummarizeInput` from
 * `@bd/judge`), its origin, and, for assign, the owner's labels:
 *
 *   { "synthetic": true, "input": { ... }, "labels": { "<echo id>": "<topic id>" | "new" },
 *     "scopes": { "<echo id>": "pass" | "block" } }
 *   { "frozenFrom": "<slot>", "input": { ... } }
 *
 * An attend case (#675) is one topic's echoes (`AttendInput`) and,
 * optionally, the owner's gate answer: `"expect": "pass"` (worth forming a
 * wave) or `"hold"` (held back).
 *
 * Every case says where it came from: `synthetic: true` (written by hand,
 * no fetched text) or `frozenFrom` (made by `freeze-cases` from a stored
 * run, so it holds fetched titles, excerpts and page texts).
 *
 * A summarize echo may have `page`: the text of its page the enrich step
 * read (#45), which the step gives the model apart from the excerpt. A case
 * with a page is one written with source text (`sourceTextRead`).
 *
 * - **Only synthetic cases are committed** (`evals/cases/`, owner, #253):
 *   fetched text must never reach a session that can write code (invariant
 *   6), and a review reads the diff. `loadCases(..., { committed: true })`
 *   refuses a frozen case, and the test over `evals/cases/` runs it.
 * - **A synthetic case's strings are value-checked:** one that looks like a
 *   URL, an email or a key (`sk-...`, `ghp_...`, a JWT, `Bearer ...`) is
 *   refused. A frozen case is not: real titles hold URLs, and it stays in a
 *   git-ignored folder on the owner's machine.
 * - **Keys are strict:** a key the format does not name is refused, at any
 *   depth, so a case holds no URL field, source name or other row data.
 *
 * Errors name the file and the path, never the value.
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative, sep } from "node:path";
import { LanguageSchema } from "../packages/contracts/src/index.ts";
import type {
  AssignInput,
  AttendInput,
  BelongInput,
  CategorizeInput,
  DriverEcho,
  DriverTopic,
  GuideInput,
  LaunchNoteInput,
  SummarizeInput,
} from "../packages/judge/src/index.ts";

/** The attention gate (#675) last, so a result lists the older tasks where it did. */
export const TASKS = [
  "assign",
  "summarize",
  "attend",
  "guide",
  "categorize",
  "launch",
  "belong",
] as const;
export type Task = (typeof TASKS)[number];

export interface AssignCase {
  id: string;
  /** Written by hand, with no fetched text. Exactly one of this and `frozenFrom`. */
  synthetic?: true;
  /** The slot it was frozen from, when it was. */
  frozenFrom?: string;
  input: AssignInput;
  /**
   * The owner's assignment for some of the echoes: a shortlisted topic id,
   * or `new` for a new topic. Written by hand, never by `freeze-cases`.
   */
  labels?: Record<string, string>;
  /**
   * The owner's scope for some of the echoes (#655): `pass` (in scope) or
   * `block` (plainly unrelated). Written by hand.
   */
  scopes?: Record<string, "pass" | "block">;
}

/** One topic for the attention scorer (#675). */
export interface AttendCase {
  id: string;
  synthetic?: true;
  frozenFrom?: string;
  input: AttendInput;
  /** The owner's gate answer: `pass` (should form) or `hold`. Written by hand. */
  expect?: "pass" | "hold";
}

export interface SummarizeCase {
  id: string;
  synthetic?: true;
  frozenFrom?: string;
  input: SummarizeInput;
}

/** One period's waves for the guide's writer (ADR 0039). */
export interface GuideCase {
  id: string;
  synthetic?: true;
  frozenFrom?: string;
  input: GuideInput;
}

/** Topics with no category for the categorize call (owner, 2026-12-21). */
export interface CategorizeCase {
  id: string;
  synthetic?: true;
  frozenFrom?: string;
  input: CategorizeInput;
  /** The expected key for some of the topics, by ref. Written by hand. */
  expect?: Record<string, string>;
}

/** New launches for the launch-notes call (ADR 0045). */
export interface LaunchCase {
  id: string;
  synthetic?: true;
  frozenFrom?: string;
  input: LaunchNoteInput;
}

/** One topic for the belonging check (ADR 0047). */
export interface BelongCase {
  id: string;
  synthetic?: true;
  frozenFrom?: string;
  input: BelongInput;
  /** The ids of the echoes that are not part of the story, by hand; empty: all are. */
  expect?: string[];
}

export interface Cases {
  assign: AssignCase[];
  /** Left out: none (#675). */
  attend?: AttendCase[];
  summarize: SummarizeCase[];
  /** Left out: none (ADR 0039). */
  guide?: GuideCase[];
  /** Left out: none (owner, 2026-12-21). */
  categorize?: CategorizeCase[];
  /** Left out: none (ADR 0045). */
  launch?: LaunchCase[];
  /** Left out: none (ADR 0047). */
  belong?: BelongCase[];
}

export type AnyCase =
  | AssignCase
  | AttendCase
  | SummarizeCase
  | GuideCase
  | CategorizeCase
  | LaunchCase
  | BelongCase;

/** A case file that does not fit the format. The message names the file and the path. */
export class CaseError extends Error {
  constructor(file: string, path: string, problem: string) {
    super(`${file}: ${path || "(root)"}: ${problem}`);
    this.name = "CaseError";
  }
}

/** Where committed cases live. Synthetic only. */
export const COMMITTED_CASES = join(import.meta.dir, "..", "evals", "cases");

/**
 * Strings a synthetic case must not hold: a URL (a scheme or `www.`), an
 * email address, or a key or token shape (OpenAI-style `sk-`, Groq `gsk_`,
 * Google `AIza`, GitHub `ghp_` and kin, Slack `xox?-`, AWS `AKIA`,
 * Cloudflare `cfat_`, a JWT, a bearer header).
 */
const UNSAFE = [
  /\p{L}[\p{L}\p{N}+.-]*:\/\/|(?:^|[^\p{L}\p{N}])www\./iu,
  /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/u,
  /(?:^|[^A-Za-z0-9])(?:sk|pk|rk)-[A-Za-z0-9_-]{8,}/,
  /\b(?:gsk_|cfat_)[A-Za-z0-9_]{8,}/,
  /\bAIza[0-9A-Za-z_-]{20,}/,
  /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,})/,
  /\bxox[abprs]-[A-Za-z0-9-]{8,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/,
  /\bBearer\s+\S{8,}/i,
];

/** A case id is its file name: letters, digits, `.`, `_` and `-`. */
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

type Fail = (path: string, problem: string) => never;

function record(v: unknown, path: string, keys: readonly string[], fail: Fail) {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(path, "must be an object");
  const o = v as Record<string, unknown>;
  for (const k of Object.keys(o)) {
    if (!keys.includes(k)) fail(path ? `${path}.${k}` : k, "is not part of the case format");
  }
  return o;
}

/** The current case's rule for strings; set per case by `parseCase`. */
let checkValues = false;

function text(v: unknown, path: string, fail: Fail): string {
  if (typeof v !== "string" || v.trim() === "") fail(path, "must be a non-empty string");
  const s = v as string;
  if (checkValues && UNSAFE.some((re) => re.test(s))) {
    fail(path, "looks like a URL, an email or a key; a synthetic case holds none");
  }
  return s;
}

function list(v: unknown, path: string, fail: Fail): unknown[] {
  if (!Array.isArray(v)) fail(path, "must be an array");
  return v as unknown[];
}

/** One echo; `page` (the page text enrich read, #45) only where `withPage`, i.e. summarize. */
function echo(v: unknown, path: string, fail: Fail, withPage = false): DriverEcho {
  const o = record(
    v,
    path,
    withPage ? ["id", "title", "summary", "page"] : ["id", "title", "summary"],
    fail,
  );
  const e: DriverEcho = {
    id: text(o.id, `${path}.id`, fail),
    title: text(o.title, `${path}.title`, fail),
  };
  if (o.summary !== undefined) e.summary = text(o.summary, `${path}.summary`, fail);
  if (o.page !== undefined) e.page = text(o.page, `${path}.page`, fail);
  return e;
}

function topic(v: unknown, path: string, fail: Fail): DriverTopic {
  const o = record(v, path, ["id", "name", "aliases", "titles"], fail);
  const t: DriverTopic = {
    id: text(o.id, `${path}.id`, fail),
    name: text(o.name, `${path}.name`, fail),
  };
  if (o.aliases !== undefined) {
    t.aliases = list(o.aliases, `${path}.aliases`, fail).map((a, i) =>
      text(a, `${path}.aliases.${i}`, fail),
    );
  }
  if (o.titles !== undefined) {
    t.titles = list(o.titles, `${path}.titles`, fail).map((a, i) =>
      text(a, `${path}.titles.${i}`, fail),
    );
  }
  return t;
}

function unique(ids: readonly string[], path: string, fail: Fail) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) fail(path, `id ${id} appears twice`);
    seen.add(id);
  }
}

/** One case of `task` from its parsed JSON; throws `CaseError`. */
export function parseCase(task: "assign", id: string, json: unknown, file?: string): AssignCase;
export function parseCase(task: "attend", id: string, json: unknown, file?: string): AttendCase;
export function parseCase(task: "guide", id: string, json: unknown, file?: string): GuideCase;
export function parseCase(
  task: "categorize",
  id: string,
  json: unknown,
  file?: string,
): CategorizeCase;
export function parseCase(task: "belong", id: string, json: unknown, file?: string): BelongCase;
export function parseCase(task: "launch", id: string, json: unknown, file?: string): LaunchCase;
export function parseCase(
  task: "summarize",
  id: string,
  json: unknown,
  file?: string,
): SummarizeCase;
export function parseCase(task: Task, id: string, json: unknown, file?: string): AnyCase;
export function parseCase(
  task: Task,
  id: string,
  json: unknown,
  file = `${task}/${id}.json`,
): AnyCase {
  const fail: Fail = (path, problem) => {
    throw new CaseError(file, path, problem);
  };
  if (!ID.test(id)) fail("", `case id ${JSON.stringify(id)} must match ${ID}`);
  const root = record(
    json,
    "",
    ["synthetic", "frozenFrom", "input", "labels", "scopes", "expect"],
    fail,
  );
  const synthetic = root.synthetic === true;
  if (
    synthetic === (root.frozenFrom !== undefined) ||
    (root.synthetic !== undefined && !synthetic)
  ) {
    fail("", "must have exactly one of synthetic: true or frozenFrom");
  }
  checkValues = synthetic;
  try {
    return parseBody(task, id, root, synthetic, fail);
  } finally {
    checkValues = false;
  }
}

function parseBody(
  task: Task,
  id: string,
  root: Record<string, unknown>,
  synthetic: boolean,
  fail: Fail,
): AnyCase {
  const frozenFrom = synthetic
    ? { synthetic: true as const }
    : { frozenFrom: text(root.frozenFrom, "frozenFrom", fail) };

  if (task === "assign") {
    if (root.expect !== undefined)
      fail("expect", "only attend, categorize and belong cases have expect");
    if (root.input === undefined) fail("input", "is required");
    const o = record(root.input, "input", ["echoes", "topics"], fail);
    const echoes = list(o.echoes, "input.echoes", fail).map((e, i) =>
      echo(e, `input.echoes.${i}`, fail),
    );
    if (echoes.length === 0) fail("input.echoes", "must have at least one echo");
    const topics = list(o.topics, "input.topics", fail).map((t, i) =>
      topic(t, `input.topics.${i}`, fail),
    );
    unique(
      echoes.map((e) => e.id),
      "input.echoes",
      fail,
    );
    unique(
      topics.map((t) => t.id),
      "input.topics",
      fail,
    );
    const out: AssignCase = { id, ...frozenFrom, input: { echoes, topics } };
    if (root.labels !== undefined) {
      const echoIds = new Set(echoes.map((e) => e.id));
      const topicIds = new Set(topics.map((t) => t.id));
      const labels = record(root.labels, "labels", [...echoIds], fail);
      out.labels = {};
      for (const [echoId, label] of Object.entries(labels)) {
        const value = text(label, `labels.${echoId}`, fail);
        if (value !== "new" && !topicIds.has(value)) {
          fail(`labels.${echoId}`, "must be a shortlisted topic id or new");
        }
        out.labels[echoId] = value;
      }
    }
    if (root.scopes !== undefined) {
      const echoIds = new Set(echoes.map((e) => e.id));
      const scopes = record(root.scopes, "scopes", [...echoIds], fail);
      out.scopes = {};
      for (const [echoId, scope] of Object.entries(scopes)) {
        const value = text(scope, `scopes.${echoId}`, fail);
        if (value !== "pass" && value !== "block")
          fail(`scopes.${echoId}`, "must be pass or block");
        out.scopes[echoId] = value as "pass" | "block";
      }
    }
    return out;
  }

  if (root.labels !== undefined) fail("labels", "only assign cases have labels");
  if (root.scopes !== undefined) fail("scopes", "only assign cases have scopes");
  if (root.input === undefined) fail("input", "is required");

  if (task === "belong") {
    const o = record(root.input, "input", ["name", "known", "echoes"], fail);
    const known = list(o.known, "input.known", fail).map((k, i) =>
      text(k, `input.known.${i}`, fail),
    );
    const echoes = list(o.echoes, "input.echoes", fail).map((e, i) =>
      echo(e, `input.echoes.${i}`, fail),
    );
    if (echoes.length === 0) fail("input.echoes", "must have at least one echo");
    const ids = echoes.map((e) => e.id);
    unique(ids, "input.echoes", fail);
    const out: BelongCase = {
      id,
      ...frozenFrom,
      input: { name: text(o.name, "input.name", fail), known, echoes },
    };
    if (root.expect !== undefined) {
      out.expect = list(root.expect, "expect", fail).map((e, i) => text(e, `expect.${i}`, fail));
      if (!out.expect.every((e) => ids.includes(e))) fail("expect", "must name the case's echoes");
      unique(out.expect, "expect", fail);
    }
    return out;
  }
  if (task === "attend") {
    const o = record(root.input, "input", ["echoes"], fail);
    const echoes = list(o.echoes, "input.echoes", fail).map((e, i) =>
      echo(e, `input.echoes.${i}`, fail),
    );
    if (echoes.length === 0) fail("input.echoes", "must have at least one echo");
    unique(
      echoes.map((e) => e.id),
      "input.echoes",
      fail,
    );
    const out: AttendCase = { id, ...frozenFrom, input: { echoes } };
    if (root.expect !== undefined) {
      if (root.expect !== "pass" && root.expect !== "hold") fail("expect", "must be pass or hold");
      out.expect = root.expect;
    }
    return out;
  }
  if (task === "categorize") {
    const o = record(root.input, "input", ["topics", "categories"], fail);
    const categories = list(o.categories, "input.categories", fail).map((c, i) =>
      text(c, `input.categories.${i}`, fail),
    );
    if (categories.length === 0) fail("input.categories", "must have at least one category");
    const topics = list(o.topics, "input.topics", fail).map((t, i) => {
      const path = `input.topics.${i}`;
      const x = record(t, path, ["ref", "title", "summary"], fail);
      const ref = text(x.ref, `${path}.ref`, fail);
      if (!/^t\d{1,2}$/.test(ref)) fail(`${path}.ref`, "must be t1, t2, ...");
      return {
        ref,
        title: text(x.title, `${path}.title`, fail),
        ...(x.summary === undefined ? {} : { summary: text(x.summary, `${path}.summary`, fail) }),
      };
    });
    if (topics.length === 0) fail("input.topics", "must have at least one topic");
    unique(
      topics.map((t) => t.ref),
      "input.topics",
      fail,
    );
    const out: CategorizeCase = { id, ...frozenFrom, input: { topics, categories } };
    if (root.expect !== undefined) {
      const expect = record(
        root.expect,
        "expect",
        topics.map((t) => t.ref),
        fail,
      );
      out.expect = {};
      for (const [ref, key] of Object.entries(expect)) {
        const value = text(key, `expect.${ref}`, fail);
        if (!categories.includes(value)) fail(`expect.${ref}`, "must be one of input.categories");
        out.expect[ref] = value;
      }
    }
    return out;
  }
  if (root.expect !== undefined) fail("expect", "only attend and categorize cases have expect");
  const languagesOf = (v: unknown) => {
    const languages = list(v, "input.languages", fail).map((l, i) => {
      const parsed = LanguageSchema.safeParse(l);
      if (!parsed.success) fail(`input.languages.${i}`, `must be one of ${LanguageSchema.options}`);
      return parsed.data as SummarizeInput["languages"][number];
    });
    if (languages.length === 0) fail("input.languages", "must have at least one language");
    return languages;
  };
  if (task === "launch") {
    const g = record(root.input, "input", ["launches", "languages"], fail);
    const launches = list(g.launches, "input.launches", fail).map((l, i) => {
      const path = `input.launches.${i}`;
      const o = record(l, path, ["ref", "title", "site", "excerpt"], fail);
      const ref = text(o.ref, `${path}.ref`, fail);
      if (!/^l\d{1,2}$/.test(ref)) fail(`${path}.ref`, "must be l1, l2, ...");
      return {
        ref,
        title: text(o.title, `${path}.title`, fail),
        site: text(o.site, `${path}.site`, fail),
        ...(o.excerpt === undefined ? {} : { excerpt: text(o.excerpt, `${path}.excerpt`, fail) }),
      };
    });
    if (launches.length === 0) fail("input.launches", "must have at least one launch");
    unique(
      launches.map((l) => l.ref),
      "input.launches",
      fail,
    );
    return { id, ...frozenFrom, input: { launches, languages: languagesOf(g.languages) } };
  }
  if (task === "guide") {
    const g = record(root.input, "input", ["kind", "final", "waves", "languages"], fail);
    const kind = text(g.kind, "input.kind", fail);
    if (kind !== "daily" && kind !== "weekly" && kind !== "monthly")
      fail("input.kind", "must be daily, weekly or monthly");
    if (typeof g.final !== "boolean") fail("input.final", "must be true or false");
    const waves = list(g.waves, "input.waves", fail).map((w, i) => {
      const path = `input.waves.${i}`;
      const o = record(w, path, ["ref", "title", "summary", "category", "formed"], fail);
      const ref = text(o.ref, `${path}.ref`, fail);
      if (!/^w\d{1,2}$/.test(ref)) fail(`${path}.ref`, "must be w1, w2, ...");
      if (typeof o.formed !== "boolean") fail(`${path}.formed`, "must be true or false");
      return {
        ref,
        title: text(o.title, `${path}.title`, fail),
        summary: text(o.summary, `${path}.summary`, fail),
        ...(o.category === undefined
          ? {}
          : { category: text(o.category, `${path}.category`, fail) }),
        formed: o.formed as boolean,
      };
    });
    if (waves.length === 0) fail("input.waves", "must have at least one wave");
    unique(
      waves.map((w) => w.ref),
      "input.waves",
      fail,
    );
    return {
      id,
      ...frozenFrom,
      input: {
        kind: kind as GuideInput["kind"],
        final: g.final as boolean,
        waves,
        languages: languagesOf(g.languages),
      },
    };
  }
  const o = record(root.input, "input", ["name", "echoes", "languages"], fail);
  const echoes = list(o.echoes, "input.echoes", fail).map((e, i) =>
    echo(e, `input.echoes.${i}`, fail, true),
  );
  if (echoes.length === 0) fail("input.echoes", "must have at least one echo");
  unique(
    echoes.map((e) => e.id),
    "input.echoes",
    fail,
  );
  return {
    id,
    ...frozenFrom,
    input: { name: text(o.name, "input.name", fail), echoes, languages: languagesOf(o.languages) },
  };
}

export interface LoadOptions {
  /** The folder is committed: a case frozen from a run is refused. */
  committed?: boolean;
}

/** Every case of `task` under `dir/<task>/`, by file name. A missing folder has none. */
export function loadTaskCases(dir: string, task: "assign", options?: LoadOptions): AssignCase[];
export function loadTaskCases(dir: string, task: "attend", options?: LoadOptions): AttendCase[];
export function loadTaskCases(dir: string, task: "guide", options?: LoadOptions): GuideCase[];
export function loadTaskCases(
  dir: string,
  task: "categorize",
  options?: LoadOptions,
): CategorizeCase[];
export function loadTaskCases(dir: string, task: "belong", options?: LoadOptions): BelongCase[];
export function loadTaskCases(dir: string, task: "launch", options?: LoadOptions): LaunchCase[];
export function loadTaskCases(
  dir: string,
  task: "summarize",
  options?: LoadOptions,
): SummarizeCase[];
export function loadTaskCases(dir: string, task: Task, options: LoadOptions = {}): AnyCase[] {
  const folder = join(dir, task);
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => {
      const file = join(task, f);
      let json: unknown;
      try {
        json = JSON.parse(readFileSync(join(folder, f), "utf8"));
      } catch {
        throw new CaseError(file, "", "is not JSON");
      }
      const c = parseCase(task, basename(f, ".json"), json, file);
      if (options.committed && c.frozenFrom !== undefined) {
        throw new CaseError(
          file,
          "frozenFrom",
          "a case frozen from a run is never committed; keep it in a git-ignored folder",
        );
      }
      return c;
    });
}

/**
 * Every file under a committed folder, at any depth and of any name. Each
 * must be a case at `<task>/<id>.json`; anything else is refused, so a stray
 * or copied file cannot sit next to the cases unchecked.
 */
function checkCommittedLayout(dir: string): void {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (entry.isDirectory()) continue;
    const file = relative(dir, join(entry.parentPath, entry.name)).split(sep).join("/");
    const [task, name, ...rest] = file.split("/");
    const isCase =
      rest.length === 0 &&
      (TASKS as readonly string[]).includes(task ?? "") &&
      name?.endsWith(".json") &&
      ID.test(basename(name, ".json")) &&
      entry.isFile();
    if (!isCase) {
      throw new CaseError(
        file,
        "",
        "is not a case: a committed folder holds only <task>/<id>.json",
      );
    }
  }
}

export function loadCases(dir: string, options: LoadOptions = {}): Cases {
  if (options.committed) checkCommittedLayout(dir);
  return {
    assign: loadTaskCases(dir, "assign", options),
    attend: loadTaskCases(dir, "attend", options),
    summarize: loadTaskCases(dir, "summarize", options),
    guide: loadTaskCases(dir, "guide", options),
    categorize: loadTaskCases(dir, "categorize", options),
    launch: loadTaskCases(dir, "launch", options),
    belong: loadTaskCases(dir, "belong", options),
  };
}
