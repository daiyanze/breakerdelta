import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { validateAssignments } from "../apps/pipeline/src/core/assign.ts";
import { validateCategories } from "../apps/pipeline/src/core/categorize.ts";
import { validateGuide } from "../apps/pipeline/src/core/guide.ts";
import { validateLaunchNotes } from "../apps/pipeline/src/core/launch-notes.ts";
import {
  type ProviderKeyHosts,
  parseProviderKeyHosts,
  resolveProviders,
  stringVars,
} from "../apps/pipeline/src/core/model.ts";
import { validateDraft } from "../apps/pipeline/src/core/validate.ts";
import {
  type AssignResult,
  type AttentionResult,
  type BelongResult,
  type CategorizeResult,
  type GuideResult,
  type LaunchNoteResult,
  type Provider,
  ProviderSchema,
  SettingsSchema,
  type SummarizeResult,
  WORKERS_AI_BINDING_URL,
} from "../packages/contracts/src/index.ts";
import {
  attentionScore,
  needsSecondVote,
  offIds,
  passesAttention,
  roundScore,
} from "../packages/core/src/index.ts";
import {
  type Attempt,
  ChainExhaustedError,
  type ChainResult,
  callChain,
  chainDriver,
  FAILURE_KINDS,
  PROMPTS,
  type Prompts,
  type ResolvedProvider,
} from "../packages/judge/src/index.ts";
import {
  type AssignCase,
  type AttendCase,
  type BelongCase,
  CaseError,
  type Cases,
  type CategorizeCase,
  COMMITTED_CASES,
  type GuideCase,
  type LaunchCase,
  loadCases,
  type SummarizeCase,
  TASKS,
  type Task,
} from "./eval-cases.ts";
import {
  REVIEW_VERSION,
  REVIEWED_LANGS,
  type ReviewedLang,
  reviewMessages,
  validateReview,
} from "./eval-review.ts";

export interface Ratio {
  n: number;
  of: number;
}

export interface Metrics {
  contract: Ratio;
  citations?: Ratio;
  languages?: Ratio;
  publishable?: Ratio;
  repaired: Ratio;
  tokens?: { calls: number; prompt: number; completion: number };
  fallback: Ratio;
  agreement?: Ratio;
  blocked?: Ratio;
  wronglyBlocked?: Ratio;
  answeredBy: { provider: string; cases: string[] }[];
  unanswered: Record<string, string[]>;
  tried: { case: string; failures: { provider: string; failure: string }[] }[];
  review?: ReviewMetrics;
}

export interface ReviewMetrics {
  prompt: string;
  reviewers: { name: string; model: string }[];
  langs: {
    lang: ReviewedLang;
    readable: Ratio;
    problems: Record<string, number>;
    unanswered: number;
  }[];
}

export function failure(attempt: Pick<Attempt, "kind" | "status">): string {
  return attempt.status !== undefined ? `http-${attempt.status}` : attempt.kind;
}

export type TaskResult =
  | { task: Task; status: "no-prompt" }
  | { task: Task; status: "no-cases"; prompt: string }
  | { task: Task; status: "no-provider"; prompt: string; cases: number; keys: string[] }
  | {
      task: Task;
      status: "ran";
      prompt: string;
      cases: number;
      providers: { name: string; model: string }[];
      metrics: Metrics;
    };

export interface EvalResult {
  sha?: string;
  minContract?: number;
  tasks: TaskResult[];
  candidates?: CandidateResult[];
}

export interface CandidateResult {
  name: string;
  model: string;
  tasks: TaskResult[];
}

export interface ProviderFile {
  assign: Provider[];
  summarize: Provider[];
  candidates?: Provider[];
  review?: Provider[];
  spacingMs?: number;
}

export interface EvalOptions {
  prompts: Prompts;
  cases: Cases;
  providers: ProviderFile;
  secret: (name: string) => string | undefined;
  providerKeyHosts?: ProviderKeyHosts;
  fetch?: typeof fetch;
}

const ratio = (n: number, of: number): Ratio => ({ n, of });

interface Misses {
  unanswered: Metrics["unanswered"];
  tried: Metrics["tried"];
}

async function ask<T>(
  id: string,
  misses: Misses,
  call: () => Promise<ChainResult<T>>,
): Promise<ChainResult<T> | null> {
  try {
    return await call();
  } catch (err) {
    const invalid = new Set(
      err instanceof ChainExhaustedError
        ? err.calls.filter((c) => c.outcome === "invalid").map((c) => c.provider)
        : [],
    );
    const failures =
      err instanceof ChainExhaustedError
        ? err.attempts.map((a) => ({
            provider: a.provider,
            failure: invalid.has(a.provider) && transient(failure(a)) ? "schema" : failure(a),
          }))
        : [];
    const last = failures.at(-1)?.failure ?? "other";
    misses.unanswered[last] = [...(misses.unanswered[last] ?? []), id];
    misses.tried.push({ case: id, failures });
    return null;
  }
}

function rank(f: string): number {
  const status = /^http-(\d+)$/.exec(f)?.[1];
  if (status !== undefined) return Number(status);
  const i = (FAILURE_KINDS as readonly string[]).indexOf(f);
  return 1000 + (i === -1 ? FAILURE_KINDS.length : i);
}

function ordered(unanswered: Metrics["unanswered"]): Metrics["unanswered"] {
  const out: Metrics["unanswered"] = {};
  for (const f of Object.keys(unanswered).sort((x, y) => rank(x) - rank(y)))
    out[f] = unanswered[f] ?? [];
  return out;
}

const noMisses = (): Misses => ({ unanswered: {}, tried: [] });

const unused = (): never => {
  throw new Error("not this task's prompt");
};

function chainCounts(
  answers: readonly (ChainResult<unknown> | null)[],
  ids: readonly string[],
  chain: readonly ResolvedProvider[],
  misses: Misses,
) {
  const got = answers.filter((a): a is ChainResult<unknown> => a !== null);
  const first = chain[0]?.name ?? "";
  const names = [...new Set(chain.map((p) => p.name))];
  const metered = got
    .flatMap((a) => a.calls)
    .filter((c) => c.usage.promptTokens !== undefined && c.usage.completionTokens !== undefined);
  const sum = (of: (c: (typeof metered)[number]) => number) =>
    metered.reduce((n, c) => n + of(c), 0);
  return {
    ...(metered.length === 0
      ? {}
      : {
          tokens: {
            calls: metered.length,
            prompt: sum((c) => c.usage.promptTokens ?? 0),
            completion: sum((c) => c.usage.completionTokens ?? 0),
          },
        }),
    contract: ratio(got.length, answers.length),
    repaired: ratio(got.filter((a) => a.repaired).length, got.length),
    fallback: ratio(got.filter((a) => a.provider !== first).length, got.length),
    answeredBy: names.map((provider) => ({
      provider,
      cases: ids.filter((_, i) => answers[i]?.provider === provider),
    })),
    unanswered: ordered(misses.unanswered),
    tried: misses.tried,
  };
}

function placed(p: { topicId: string } | { newTopic: string }): string {
  return "topicId" in p ? p.topicId : "new";
}

async function evalAssign(
  cases: readonly AssignCase[],
  chain: ResolvedProvider[],
  prompt: NonNullable<Prompts["assign"]>,
  fetchImpl?: typeof fetch,
): Promise<Metrics> {
  const driver = chainDriver(
    chain,
    { assign: (i) => prompt.messages(i), summarize: unused, versions: { assign: prompt.version } },
    fetchImpl ? { fetch: fetchImpl } : {},
  );
  const answers: (ChainResult<AssignResult> | null)[] = [];
  const misses = noMisses();
  let echoes = 0;
  let kept = 0;
  let labelled = 0;
  let agreed = 0;
  let blockLabels = 0;
  let blockedRight = 0;
  let passLabels = 0;
  let blockedWrong = 0;
  const categories = SettingsSchema.parse({}).topicCategories;
  for (const c of cases) {
    const input = { ...c.input, categories: c.input.categories ?? categories };
    const answer = await ask(c.id, misses, () => driver.assign(input));
    answers.push(answer);
    echoes += c.input.echoes.length;
    const { placements } = answer
      ? validateAssignments(
          c.input.echoes,
          c.input.topics.map((t) => t.id),
          answer.value,
          categories,
        )
      : { placements: new Map() };
    kept += placements.size;
    for (const [echoId, label] of Object.entries(c.labels ?? {})) {
      labelled++;
      const p = placements.get(echoId);
      if (p && placed(p) === label) agreed++;
    }
    for (const [echoId, label] of Object.entries(c.scopes ?? {})) {
      const answered = placements.get(echoId)?.scope === "block";
      if (label === "block") {
        blockLabels++;
        if (answered) blockedRight++;
      } else {
        passLabels++;
        if (answered) blockedWrong++;
      }
    }
  }
  const metrics: Metrics = {
    ...chainCounts(
      answers,
      cases.map((c) => c.id),
      chain,
      misses,
    ),
    citations: ratio(kept, echoes),
  };
  if (labelled > 0) metrics.agreement = ratio(agreed, labelled);
  if (blockLabels > 0) metrics.blocked = ratio(blockedRight, blockLabels);
  if (passLabels > 0) metrics.wronglyBlocked = ratio(blockedWrong, passLabels);
  return metrics;
}

async function evalAttend(
  cases: readonly AttendCase[],
  chain: ResolvedProvider[],
  prompt: NonNullable<Prompts["attend"]>,
  fetchImpl?: typeof fetch,
): Promise<Metrics> {
  const driver = chainDriver(
    chain,
    {
      assign: unused,
      summarize: unused,
      attend: (i) => prompt.messages(i),
      versions: { attend: prompt.version },
    },
    fetchImpl ? { fetch: fetchImpl } : {},
  );
  const settings = SettingsSchema.parse({});
  const answers: (ChainResult<AttentionResult> | null)[] = [];
  const misses = noMisses();
  let labelled = 0;
  let agreed = 0;
  for (const c of cases) {
    const attend = driver.attend;
    if (!attend) throw new Error("no attend driver");
    const first = await ask(c.id, misses, () => attend(c.input));
    answers.push(first);
    if (!first) continue;
    const votes = [attentionScore(first.value, settings.attentionWeights)];
    const [one] = votes;
    if (
      one !== undefined &&
      needsSecondVote(one, settings.attentionThreshold, settings.attentionBand)
    ) {
      const second = await attend(c.input).catch(() => null);
      if (second) votes.push(attentionScore(second.value, settings.attentionWeights));
    }
    if (c.expect === undefined) continue;
    labelled++;
    const pass = passesAttention(roundScore(votes), settings.attentionThreshold);
    if (pass === (c.expect === "pass")) agreed++;
  }
  const metrics: Metrics = chainCounts(
    answers,
    cases.map((c) => c.id),
    chain,
    misses,
  );
  if (labelled > 0) metrics.agreement = ratio(agreed, labelled);
  return metrics;
}

async function evalBelong(
  cases: readonly BelongCase[],
  chain: ResolvedProvider[],
  prompt: NonNullable<Prompts["belong"]>,
  fetchImpl?: typeof fetch,
): Promise<Metrics> {
  const driver = chainDriver(
    chain,
    {
      assign: unused,
      summarize: unused,
      belong: (i) => prompt.messages(i),
      versions: { belong: prompt.version },
    },
    fetchImpl ? { fetch: fetchImpl } : {},
  );
  const answers: (ChainResult<BelongResult> | null)[] = [];
  const misses = noMisses();
  let answered = 0;
  let cited = 0;
  const out = { caught: 0, of: 0 };
  const kept = { wrong: 0, of: 0 };
  for (const c of cases) {
    const belong = driver.belong;
    if (!belong) throw new Error("no belong driver");
    const result = await ask(c.id, misses, () => belong(c.input));
    answers.push(result);
    if (!result) continue;
    answered++;
    const offered = c.input.echoes.map((e) => e.id);
    const off = offIds(offered, result.value.notThisStory);
    if (off === null) continue;
    cited++;
    if (c.expect === undefined) continue;
    for (const id of offered) {
      const named = off.includes(id) ? 1 : 0;
      if (c.expect.includes(id)) {
        out.of++;
        out.caught += named;
      } else {
        kept.of++;
        kept.wrong += named;
      }
    }
  }
  const metrics: Metrics = chainCounts(
    answers,
    cases.map((c) => c.id),
    chain,
    misses,
  );
  metrics.citations = ratio(cited, answered);
  if (out.of > 0) metrics.blocked = ratio(out.caught, out.of);
  if (kept.of > 0) metrics.wronglyBlocked = ratio(kept.wrong, kept.of);
  return metrics;
}

async function evalGuide(
  cases: readonly GuideCase[],
  chain: ResolvedProvider[],
  prompt: NonNullable<Prompts["guide"]>,
  fetchImpl?: typeof fetch,
): Promise<Metrics> {
  const driver = chainDriver(
    chain,
    {
      assign: unused,
      summarize: unused,
      guide: (i) => prompt.messages(i),
      versions: { guide: prompt.version },
    },
    fetchImpl ? { fetch: fetchImpl } : {},
  );
  const answers: (ChainResult<GuideResult> | null)[] = [];
  const misses = noMisses();
  let cited = 0;
  let complete = 0;
  let publishable = 0;
  for (const c of cases) {
    const guide = driver.guide;
    if (!guide) throw new Error("no guide driver");
    const answer = await ask(c.id, misses, () => guide(c.input));
    answers.push(answer);
    if (!answer) continue;
    const offered = c.input.waves.map((w) => w.ref);
    const asked = [...new Set(c.input.languages)];
    const langs = answer.value.texts.map((t) => t.lang);
    if (
      answer.value.texts.every((t) =>
        t.paragraphs.every((p) => p.refs.every((r) => offered.includes(r))),
      )
    )
      cited++;
    if (langs.length === asked.length && asked.every((l) => langs.includes(l))) complete++;
    const verdict = validateGuide(
      answer.value,
      offered,
      asked,
      c.input.waves.flatMap((w) => [w.title, w.summary]).join("\n"),
    );
    if (verdict.ok) publishable++;
  }
  const counts = chainCounts(
    answers,
    cases.map((c) => c.id),
    chain,
    misses,
  );
  const n = counts.contract.n;
  return {
    ...counts,
    citations: ratio(cited, n),
    languages: ratio(complete, n),
    publishable: ratio(publishable, n),
  };
}

async function evalCategorize(
  cases: readonly CategorizeCase[],
  chain: ResolvedProvider[],
  prompt: NonNullable<Prompts["categorize"]>,
  fetchImpl?: typeof fetch,
): Promise<Metrics> {
  const driver = chainDriver(
    chain,
    {
      assign: unused,
      summarize: unused,
      categorize: (i) => prompt.messages(i),
      versions: { categorize: prompt.version },
    },
    fetchImpl ? { fetch: fetchImpl } : {},
  );
  const answers: (ChainResult<CategorizeResult> | null)[] = [];
  const misses = noMisses();
  let kept = 0;
  let agreed = 0;
  let expected = 0;
  for (const c of cases) {
    const categorize = driver.categorize;
    if (!categorize) throw new Error("no categorize driver");
    const answer = await ask(c.id, misses, () => categorize(c.input));
    answers.push(answer);
    const expect = Object.entries(c.expect ?? {});
    expected += expect.length;
    if (!answer) continue;
    const offered = c.input.topics.map((t) => ({ ref: t.ref, id: t.ref }));
    const placed = validateCategories(answer.value, offered, c.input.categories);
    if (placed.size === c.input.topics.length) kept++;
    for (const [ref, key] of expect) if (placed.get(ref) === key) agreed++;
  }
  const counts = chainCounts(
    answers,
    cases.map((c) => c.id),
    chain,
    misses,
  );
  return {
    ...counts,
    citations: ratio(kept, counts.contract.n),
    ...(expected > 0 ? { agreement: ratio(agreed, expected) } : {}),
  };
}

async function evalLaunch(
  cases: readonly LaunchCase[],
  chain: ResolvedProvider[],
  prompt: NonNullable<Prompts["launch"]>,
  fetchImpl?: typeof fetch,
): Promise<Metrics> {
  const driver = chainDriver(
    chain,
    {
      assign: unused,
      summarize: unused,
      launch: (i) => prompt.messages(i),
      versions: { launch: prompt.version },
    },
    fetchImpl ? { fetch: fetchImpl } : {},
  );
  const answers: (ChainResult<LaunchNoteResult> | null)[] = [];
  const misses = noMisses();
  let whole = 0;
  let lined = 0;
  let offered = 0;
  for (const c of cases) {
    const launch = driver.launch;
    if (!launch) throw new Error("no launch driver");
    const answer = await ask(c.id, misses, () => launch(c.input));
    answers.push(answer);
    offered += c.input.launches.length;
    if (!answer) continue;
    const kept = validateLaunchNotes(
      answer.value,
      c.input.launches.map((l) => ({ ...l, id: l.ref })),
      c.input.languages,
    );
    if (kept.size === answer.value.notes.length) whole++;
    lined += kept.size;
  }
  const counts = chainCounts(
    answers,
    cases.map((c) => c.id),
    chain,
    misses,
  );
  return {
    ...counts,
    citations: ratio(whole, counts.contract.n),
    publishable: ratio(lined, offered),
  };
}

async function evalSummarize(
  cases: readonly SummarizeCase[],
  chain: ResolvedProvider[],
  prompt: NonNullable<Prompts["summarize"]>,
  fetchImpl?: typeof fetch,
  reviewChain: readonly ResolvedProvider[] = [],
): Promise<Metrics> {
  const driver = chainDriver(
    chain,
    {
      assign: unused,
      summarize: (i) => prompt.messages(i),
      versions: { summarize: prompt.version },
    },
    fetchImpl ? { fetch: fetchImpl } : {},
  );
  const answers: (ChainResult<SummarizeResult> | null)[] = [];
  const misses = noMisses();
  let cited = 0;
  let complete = 0;
  let publishable = 0;
  for (const c of cases) {
    const answer = await ask(c.id, misses, () => driver.summarize(c.input));
    answers.push(answer);
    if (!answer) continue;
    const offered = c.input.echoes.map((e) => e.id);
    const asked = [...new Set(c.input.languages)];
    const langs = answer.value.texts.map((t) => t.lang);
    if (answer.value.evidenceEchoIds.every((id) => offered.includes(id))) cited++;
    if (langs.length === asked.length && asked.every((l) => langs.includes(l))) complete++;
    const verdict = validateDraft(
      {
        topicId: c.id,
        reason: "formed",
        offered,
        languages: asked,
        provider: answer.provider,
        model: answer.model,
        answer: answer.value,
        sourceTextRead: c.input.echoes.some((e) => e.page !== undefined),
      },
      c.input.echoes.flatMap((e) => [e.title, e.summary ?? ""]).join("\n"),
    );
    if (verdict.ok) publishable++;
  }
  const counts = chainCounts(
    answers,
    cases.map((c) => c.id),
    chain,
    misses,
  );
  const n = counts.contract.n;
  const metrics: Metrics = {
    ...counts,
    citations: ratio(cited, n),
    languages: ratio(complete, n),
    publishable: ratio(publishable, n),
  };
  if (reviewChain.length > 0) metrics.review = await spotCheck(answers, reviewChain, fetchImpl);
  return metrics;
}

async function spotCheck(
  answers: readonly (ChainResult<SummarizeResult> | null)[],
  reviewChain: readonly ResolvedProvider[],
  fetchImpl?: typeof fetch,
): Promise<ReviewMetrics> {
  const langs: ReviewMetrics["langs"] = [];
  for (const lang of REVIEWED_LANGS) {
    let judged = 0;
    let readable = 0;
    let unanswered = 0;
    const problems: Record<string, number> = {};
    for (const answer of answers) {
      for (const t of answer?.value.texts ?? []) {
        if (t.lang !== lang) continue;
        try {
          const verdict = await callChain(
            reviewChain,
            reviewMessages(lang, t.title, t.body),
            validateReview,
            {
              ...(fetchImpl ? { fetch: fetchImpl } : {}),
              promptVersion: REVIEW_VERSION,
            },
          );
          judged++;
          if (verdict.value.readable) readable++;
          else problems[verdict.value.problem] = (problems[verdict.value.problem] ?? 0) + 1;
        } catch {
          unanswered++;
        }
      }
    }
    langs.push({ lang, readable: ratio(readable, judged), problems, unanswered });
  }
  return {
    prompt: REVIEW_VERSION,
    reviewers: reviewChain.map((p) => ({ name: p.name, model: p.model })),
    langs,
  };
}

export async function runEval(options: EvalOptions): Promise<TaskResult[]> {
  const out: TaskResult[] = [];
  for (const task of TASKS) {
    const prompt = options.prompts[task];
    if (!prompt) {
      out.push({ task, status: "no-prompt" });
      continue;
    }
    const cases = options.cases[task] ?? [];
    if (cases.length === 0) {
      out.push({ task, status: "no-cases", prompt: prompt.version });
      continue;
    }
    const configured =
      options.providers[
        task === "attend" || task === "belong"
          ? "assign"
          : task === "guide" || task === "categorize" || task === "launch"
            ? "summarize"
            : task
      ];
    const chain = resolveProviders(configured, options.secret, options.providerKeyHosts);
    if (chain.length === 0) {
      const keys = [...new Set(configured.flatMap((p) => (p.apiKeyRef ? [p.apiKeyRef] : [])))];
      out.push({ task, status: "no-provider", prompt: prompt.version, cases: cases.length, keys });
      continue;
    }
    const metrics =
      task === "assign"
        ? await evalAssign(
            options.cases.assign,
            chain,
            options.prompts.assign as NonNullable<Prompts["assign"]>,
            options.fetch,
          )
        : task === "belong"
          ? await evalBelong(
              options.cases.belong ?? [],
              chain,
              options.prompts.belong as NonNullable<Prompts["belong"]>,
              options.fetch,
            )
          : task === "attend"
            ? await evalAttend(
                options.cases.attend ?? [],
                chain,
                options.prompts.attend as NonNullable<Prompts["attend"]>,
                options.fetch,
              )
            : task === "launch"
              ? await evalLaunch(
                  options.cases.launch ?? [],
                  chain,
                  options.prompts.launch as NonNullable<Prompts["launch"]>,
                  options.fetch,
                )
              : task === "categorize"
                ? await evalCategorize(
                    options.cases.categorize ?? [],
                    chain,
                    options.prompts.categorize as NonNullable<Prompts["categorize"]>,
                    options.fetch,
                  )
                : task === "guide"
                  ? await evalGuide(
                      options.cases.guide ?? [],
                      chain,
                      options.prompts.guide as NonNullable<Prompts["guide"]>,
                      options.fetch,
                    )
                  : await evalSummarize(
                      options.cases.summarize,
                      chain,
                      options.prompts.summarize as NonNullable<Prompts["summarize"]>,
                      options.fetch,
                      resolveProviders(
                        options.providers.review ?? [],
                        options.secret,
                        options.providerKeyHosts,
                      ),
                    );
    out.push({
      task,
      status: "ran",
      prompt: prompt.version,
      cases: cases.length,
      providers: chain.map((p) => ({ name: p.name, model: p.model })),
      metrics,
    });
  }
  return out;
}

export async function runCandidates(options: EvalOptions): Promise<CandidateResult[]> {
  const out: CandidateResult[] = [];
  for (const candidate of options.providers.candidates ?? []) {
    const alone: ProviderFile = {
      assign: [candidate],
      summarize: [candidate],
      ...(options.providers.review ? { review: options.providers.review } : {}),
    };
    out.push({
      name: candidate.name,
      model: candidate.model,
      tasks: await runEval({ ...options, providers: alone }),
    });
  }
  return out;
}

export function spaced(
  fetchImpl: typeof fetch,
  ms: number,
  sleep: (ms: number) => Promise<void> = (t) => new Promise((r) => setTimeout(r, t)),
  now: () => number = Date.now,
): typeof fetch {
  if (ms <= 0) return fetchImpl;
  const last = new Map<string, number>();
  return (async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    const host = new URL(url).host;
    const prev = last.get(host);
    if (prev !== undefined) {
      const wait = prev + ms - now();
      if (wait > 0) await sleep(wait);
    }
    last.set(host, now());
    return fetchImpl(input, init);
  }) as typeof fetch;
}

export function evaluated(tasks: readonly TaskResult[]): boolean {
  return tasks.every((t) => t.status === "no-prompt" || t.status === "ran");
}

export const DEFAULT_MIN_CONTRACT = 0.5;

export function needed(min: number, of: number): number {
  let n = 0;
  while (n < of && n / of < min) n++;
  return n;
}

export function transient(failure: string): boolean {
  return /^http-(429|5\d\d|5xx)$/.test(failure) || failure === "timeout" || failure === "network";
}

export function unavailable(task: TaskResult): number {
  if (task.status !== "ran") return 0;
  return task.metrics.tried.filter(
    (c) => c.failures.length > 0 && c.failures.every((f) => transient(f.failure)),
  ).length;
}

export function inconclusive(task: TaskResult): boolean {
  if (task.status !== "ran") return false;
  return unavailable(task) * 2 > task.metrics.contract.of;
}

export function belowFloor(task: TaskResult, min: number): boolean {
  if (task.status !== "ran" || inconclusive(task)) return false;
  const { n } = task.metrics.contract;
  const of = task.metrics.contract.of - unavailable(task);
  return of > 0 && n < needed(min, of);
}

export function passed(tasks: readonly TaskResult[], min: number): boolean {
  return evaluated(tasks) && !tasks.some((t) => belowFloor(t, min));
}

export function parseMinContract(value: string): number | null {
  if (!/^(\d+(\.\d+)?|\.\d+)$/.test(value)) return null;
  const min = Number(value);
  return min >= 0 && min <= 1 ? min : null;
}

export const MARKER = "<!-- bd-evals -->";

function cell(r: Ratio | undefined): string {
  if (!r) return "-";
  if (r.of === 0) return "0/0";
  return `${r.n}/${r.of} (${Math.round((r.n / r.of) * 100)}%)`;
}

export function report(result: EvalResult): string {
  const lines = [MARKER, `### Eval${result.sha ? ` for ${result.sha.slice(0, 7)}` : ""}`, ""];
  const ran = result.tasks.filter((t) => t.status === "ran");
  if (ran.length > 0) {
    lines.push(
      "| task | prompt | cases | contract | citations | languages | publishable | repaired | fallback | agreement | blocked | wrongly blocked |",
      "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
    );
    for (const t of ran) {
      const m = t.metrics;
      lines.push(
        `| ${t.task} | \`${t.prompt}\` | ${t.cases} | ${cell(m.contract)} | ${cell(m.citations)} | ${cell(m.languages)} | ${cell(m.publishable)} | ${cell(m.repaired)} | ${cell(m.fallback)} | ${cell(m.agreement)} | ${cell(m.blocked)} | ${cell(m.wronglyBlocked)} |`,
      );
    }
    lines.push("");
    for (const t of ran) {
      lines.push(
        `- ${t.task} chain: ${t.providers.map((p) => `${p.name} \`${p.model}\``).join(", ")}`,
      );
    }
    const ids = (list: readonly string[]) => list.map((id) => `\`${id}\``).join(", ");
    for (const t of ran) {
      const by = t.metrics.answeredBy.map(({ provider, cases }, i) =>
        i === 0 || cases.length === 0
          ? `${provider} ${cases.length}`
          : `${provider} ${cases.length} (${ids(cases)})`,
      );
      lines.push(`- ${t.task} answered by: ${by.join("; ")}`);
    }
    for (const t of ran) {
      const kinds = Object.entries(t.metrics.unanswered);
      lines.push(
        kinds.length === 0
          ? `- ${t.task} unanswered: none`
          : `- ${t.task} unanswered, by why the last provider failed: ${kinds
              .map(([kind, list]) => `\`${kind}\` ${list.length} (${ids(list)})`)
              .join("; ")}`,
      );
      if (t.metrics.review) lines.push(`- ${t.task} ${spotCheckLine(t.metrics.review)}`);
      if (t.metrics.tried.length > 0) {
        lines.push(
          `- ${t.task} unanswered, why each provider failed: ${t.metrics.tried
            .map(
              (c) =>
                `\`${c.case}\` (${c.failures.map((f) => `${f.provider} \`${f.failure}\``).join(", ") || "no provider tried"})`,
            )
            .join("; ")}`,
        );
      }
    }
    lines.push("");
  }
  if (result.candidates && result.candidates.length > 0)
    lines.push(...candidateLines(result.candidates));
  const min = result.minContract ?? DEFAULT_MIN_CONTRACT;
  for (const t of result.tasks) {
    if (t.status === "ran" && inconclusive(t)) {
      lines.push(
        `- ${t.task}: providers unavailable (rate limit, server error, timeout or network) for ${unavailable(t)}/${t.metrics.contract.of} cases. **Inconclusive: run the eval again before merging a prompt or model change.**`,
      );
    }
    if (t.status === "ran" && !inconclusive(t) && unavailable(t) > 0) {
      lines.push(
        `- ${t.task}: ${unavailable(t)}/${t.metrics.contract.of} cases left out of the floor: providers unavailable (rate limit, server error, timeout or network). **Not fully measured: run the eval again before merging a prompt or model change.**`,
      );
    }
    if (belowFloor(t, min) && t.status === "ran") {
      const { n } = t.metrics.contract;
      const of = t.metrics.contract.of - unavailable(t);
      lines.push(
        `- ${t.task}: contract ${n}/${of} is below the floor of ${min} (at least ${needed(min, of)}/${of}). **Below the floor.**`,
      );
    }
    if (t.status === "no-prompt") lines.push(`- ${t.task}: no prompt ships, nothing to evaluate.`);
    if (t.status === "no-cases") {
      lines.push(
        `- ${t.task}: prompt \`${t.prompt}\` has no cases in \`evals/cases/${t.task}/\`. **Not evaluated.**`,
      );
    }
    if (t.status === "no-provider") {
      const keys =
        t.keys.length > 0
          ? `set ${t.keys.map((k) => `\`${k}\``).join(" or ")}`
          : "add a provider to `evals/providers.json`";
      lines.push(
        `- ${t.task}: prompt \`${t.prompt}\`, ${t.cases} cases, but no provider has a key (${keys} in the \`evals\` environment). **Not evaluated.**`,
      );
    }
  }
  lines.push(
    "",
    "Metrics are defined in `evals/README.md`. citations, languages and publishable count answered cases.",
  );
  return `${lines.join("\n")}\n`;
}

function spotCheckLine(r: ReviewMetrics): string {
  const per = r.langs
    .filter((l) => l.readable.of > 0 || l.unanswered > 0)
    .map((l) => {
      const problems = Object.entries(l.problems)
        .map(([kind, n]) => `\`${kind}\` ${n}`)
        .join(", ");
      return `${l.lang} ${cell(l.readable)} readable${problems ? ` (${problems})` : ""}${
        l.unanswered > 0 ? `, ${l.unanswered} with no verdict` : ""
      }`;
    });
  const by = r.reviewers.map((p) => `${p.name} \`${p.model}\``).join(", ") || "no reviewer";
  return `spot-check (\`${r.prompt}\`, tool-less, by ${by}): ${per.join("; ")}`;
}

function candidateLines(candidates: readonly CandidateResult[]): string[] {
  const lines = [
    "#### Candidates, each alone",
    "",
    "| candidate | model | task | contract | citations | languages | publishable | repaired | agreement | blocked | wrongly blocked | zh readable | zh-Hant readable | ja readable |",
    "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
  ];
  const notes: string[] = [];
  for (const c of candidates) {
    for (const t of c.tasks) {
      if (t.status === "ran") {
        const m = t.metrics;
        const lang = (l: ReviewedLang) => cell(m.review?.langs.find((x) => x.lang === l)?.readable);
        lines.push(
          `| ${c.name} | \`${c.model}\` | ${t.task} | ${cell(m.contract)} | ${cell(m.citations)} | ${cell(m.languages)} | ${cell(m.publishable)} | ${cell(m.repaired)} | ${cell(m.agreement)} | ${cell(m.blocked)} | ${cell(m.wronglyBlocked)} | ${lang("zh")} | ${lang("zh-Hant")} | ${lang("ja")} |`,
        );
        const kinds = Object.entries(m.unanswered);
        if (kinds.length > 0)
          notes.push(
            `- ${c.name} \`${c.model}\` ${t.task} unanswered: ${kinds.map(([k, l]) => `\`${k}\` ${l.length}`).join("; ")}`,
          );
        if (m.tokens)
          notes.push(
            `- ${c.name} \`${c.model}\` ${t.task} tokens a call: ${Math.round(m.tokens.prompt / m.tokens.calls)} in, ${Math.round(m.tokens.completion / m.tokens.calls)} out (${m.tokens.calls} calls)`,
          );
        if (m.review) notes.push(`- ${c.name} \`${c.model}\` ${t.task} ${spotCheckLine(m.review)}`);
      } else if (t.status === "no-provider") {
        notes.push(
          `- ${c.name} \`${c.model}\` ${t.task}: no key (${t.keys.map((k) => `\`${k}\``).join(", ")}). **Not evaluated.**`,
        );
      }
    }
  }
  return [...lines, "", ...notes, ""];
}

const PROVIDER_LISTS = ["candidates", "review"] as const;
const CHAINS = ["assign", "summarize"] as const;

export function parseProviders(json: unknown): ProviderFile {
  const o = (typeof json === "object" && json !== null ? json : {}) as Record<string, unknown>;
  const out: ProviderFile = { assign: [], summarize: [] };
  for (const key of Object.keys(o)) {
    if (
      !(CHAINS as readonly string[]).includes(key) &&
      !(PROVIDER_LISTS as readonly string[]).includes(key) &&
      key !== "spacingMs"
    )
      throw new Error(`providers: ${key} is not a task`);
  }
  const list = (key: string): Provider[] => {
    const chain = o[key] ?? [];
    if (!Array.isArray(chain)) throw new Error(`providers: ${key} must be an array`);
    return chain.map((p, i) => {
      const parsed = ProviderSchema.strict().safeParse(p);
      if (!parsed.success) throw new Error(`providers: ${key}.${i} is not a provider`);
      return parsed.data;
    });
  };
  for (const chain of CHAINS) out[chain] = list(chain);
  for (const key of PROVIDER_LISTS) if (key in o) out[key] = list(key);
  if ("spacingMs" in o) {
    const ms = o.spacingMs;
    if (typeof ms !== "number" || !Number.isInteger(ms) || ms < 0 || ms > 60_000)
      throw new Error(
        "providers: spacingMs must be a whole number of milliseconds from 0 to 60000",
      );
    out.spacingMs = ms;
  }
  return out;
}

export function bindingStandIn(
  providers: ProviderFile,
  env: Record<string, string | undefined>,
): { providers: ProviderFile; secret: (name: string) => string | undefined } {
  const account = env.CF_ACCOUNT_ID?.trim() ?? "";
  const known = /^[0-9a-f]{32}$/i.test(account);
  const swap = (list: readonly Provider[]): Provider[] =>
    list.map((p) =>
      p.baseUrl === WORKERS_AI_BINDING_URL
        ? {
            ...p,
            baseUrl: `https://api.cloudflare.com/client/v4/accounts/${known ? account : "unset"}/ai/v1`,
            apiKeyRef: "CF_AI_TOKEN",
          }
        : p,
    );
  const out: ProviderFile = {
    ...providers,
    assign: swap(providers.assign),
    summarize: swap(providers.summarize),
  };
  for (const key of PROVIDER_LISTS) {
    const list = providers[key];
    if (list) out[key] = swap(list);
  }
  const vars = stringVars(env);
  return {
    providers: out,
    secret: (name) => (name === "CF_AI_TOKEN" && !known ? undefined : vars(name)),
  };
}

export function isCommitted(dir: string): boolean {
  return resolve(dir) === resolve(COMMITTED_CASES);
}

export interface Io {
  out(line: string): void;
  env: Record<string, string | undefined>;
  fetch?: typeof fetch;
  prompts?: Prompts;
}

const defaultIo: Io = { out: (line) => console.log(line), env: process.env };

function parseOptions(argv: readonly string[]) {
  return parseArgs({
    args: [...argv],
    options: {
      cases: { type: "string", default: COMMITTED_CASES },
      providers: { type: "string", default: join(COMMITTED_CASES, "..", "providers.json") },
      report: { type: "string" },
      json: { type: "string" },
      sha: { type: "string" },
      "min-contract": { type: "string" },
      help: { type: "boolean" },
    },
  }).values;
}

export async function main(argv: readonly string[], io: Io = defaultIo): Promise<number> {
  let values: ReturnType<typeof parseOptions>;
  try {
    values = parseOptions(argv);
  } catch {
    io.out("bad arguments: see --help");
    return 2;
  }
  if (values.help) {
    io.out(
      "usage: bun scripts/eval.ts [--cases dir] [--providers file] [--report out.md] [--json out.json] [--sha commit] [--min-contract 0.5]",
    );
    return 0;
  }
  const minContract =
    values["min-contract"] === undefined
      ? DEFAULT_MIN_CONTRACT
      : parseMinContract(values["min-contract"]);
  if (minContract === null) {
    io.out("--min-contract must be a number from 0 to 1");
    return 2;
  }
  let cases: Cases;
  let providers: ProviderFile;
  try {
    cases = loadCases(values.cases, { committed: isCommitted(values.cases) });
    providers = existsSync(values.providers)
      ? parseProviders(JSON.parse(readFileSync(values.providers, "utf8")))
      : { assign: [], summarize: [] };
  } catch (err) {
    io.out(err instanceof CaseError || err instanceof Error ? err.message : String(err));
    return 2;
  }
  const fetchImpl = spaced(io.fetch ?? fetch, providers.spacingMs ?? 0);
  const standIn = bindingStandIn(providers, io.env);
  const options: EvalOptions = {
    prompts: io.prompts ?? PROMPTS,
    cases,
    providers: standIn.providers,
    secret: standIn.secret,
    providerKeyHosts: parseProviderKeyHosts(io.env.BD_PROVIDER_KEYS),
    fetch: fetchImpl,
  };
  const tasks = await runEval(options);
  const candidates = await runCandidates(options);
  const result: EvalResult = {
    ...(values.sha ? { sha: values.sha } : {}),
    minContract,
    tasks,
    ...(candidates.length > 0 ? { candidates } : {}),
  };
  const markdown = report(result);
  if (values.report) writeFileSync(values.report, markdown);
  if (values.json) writeFileSync(values.json, `${JSON.stringify(result, null, 2)}\n`);
  io.out(markdown.trimEnd());
  if (!passed(tasks, minContract)) return 1;
  return tasks.some((t) => unavailable(t) > 0) ? 3 : 0;
}

if (import.meta.main) process.exit(await main(process.argv.slice(2)));
