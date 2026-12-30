import {
  type AssignResult,
  AssignResultSchema,
  type AttentionResult,
  AttentionResultSchema,
  type BelongResult,
  BelongResultSchema,
  type CategorizeResult,
  CategorizeResultSchema,
  type GuideResult,
  GuideResultSchema,
  type LaunchNoteResult,
  LaunchNoteResultSchema,
  type SummarizeResult,
  SummarizeResultSchema,
} from "@bd/contracts";
import type { SpendGuard, TokenPrice } from "./budget.ts";
import type {
  AssignInput,
  AttendInput,
  BelongInput,
  CategorizeInput,
  GuideInput,
  LaunchNoteInput,
  ModelDriver,
  SummarizeInput,
} from "./driver.ts";
import { type ProviderGate, type RateLimit, readRateLimitBody, readRetryAfter } from "./pace.ts";
import type { Prompts } from "./prompts.ts";

export {
  type GateOptions,
  type LimitWindow,
  type ProviderGate,
  providerGate,
  type RateLimit,
  readRateLimitBody,
  readRetryAfter,
} from "./pace.ts";

export interface ResolvedProvider {
  name: string;
  baseUrl: string;
  model: string;
  apiKey?: string;
  thinking?: "off" | undefined;
  price?: TokenPrice | undefined;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export type Validation<T> = { ok: true; value: T } | { ok: false; error: string };
export type Validate<T> = (raw: unknown) => Validation<T>;

export interface Usage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface ModelCall {
  provider: string;
  model: string;
  promptVersion: string | null;
  outcome: "ok" | "invalid" | "error";
  fallback: boolean;
  usage: Usage;
  failure?: FailureKind;
  status?: number;
  retryAfterSeconds?: number;
  limitWindow?: RateLimit["window"];
}

export interface ChainResult<T> {
  value: T;
  provider: string;
  model: string;
  promptVersion: string | null;
  repaired: boolean;
  calls: ModelCall[];
}

export const FAILURE_KINDS = [
  "http-429",
  "http-4xx",
  "http-5xx",
  "timeout",
  "network",
  "empty",
  "not-json",
  "schema",
  "budget",
  "other",
] as const;
export type FailureKind = (typeof FAILURE_KINDS)[number];

export interface Attempt {
  provider: string;
  error: string;
  kind: FailureKind;
  status?: number;
}

export class HttpStatusError extends Error {
  readonly status: number;
  readonly limit: RateLimit;
  constructor(status: number, limit: RateLimit = {}) {
    super(`HTTP ${status}`);
    this.name = "HttpStatusError";
    this.status = status;
    this.limit = limit;
  }
}

class HeldBackError extends Error {
  constructor() {
    super("rate limited, held back");
    this.name = "HeldBackError";
  }
}

class OverBudgetError extends Error {
  constructor() {
    super("over the model budget");
    this.name = "OverBudgetError";
  }
}

class EmptyCompletionError extends Error {
  constructor() {
    super("empty completion");
    this.name = "EmptyCompletionError";
  }
}

export function failureKind(err: unknown): FailureKind {
  if (err instanceof HttpStatusError) {
    if (err.status === 429) return "http-429";
    if (err.status >= 400 && err.status < 500) return "http-4xx";
    if (err.status >= 500 && err.status < 600) return "http-5xx";
    return "other";
  }
  if (err instanceof HeldBackError) return "http-429";
  if (err instanceof OverBudgetError) return "budget";
  if (err instanceof EmptyCompletionError) return "empty";
  const name = (err as { name?: unknown } | null)?.name;
  if (name === "TimeoutError" || name === "AbortError") return "timeout";
  if (err instanceof TypeError) return "network";
  return "other";
}

export class ChainExhaustedError extends Error {
  readonly attempts: Attempt[];
  readonly calls: ModelCall[];
  constructor(attempts: Attempt[], calls: ModelCall[] = []) {
    super(`all providers failed: ${attempts.map((a) => `${a.provider}: ${a.error}`).join("; ")}`);
    this.name = "ChainExhaustedError";
    this.attempts = attempts;
    this.calls = calls;
  }
}

export function callsOf(err: unknown): ModelCall[] {
  return err instanceof ChainExhaustedError ? err.calls : [];
}

export interface ChainOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
  promptVersion?: string;
  gate?: ProviderGate;
  spend?: SpendGuard;
}

export async function callChain<T>(
  providers: readonly ResolvedProvider[],
  messages: readonly ChatMessage[],
  validate: Validate<T>,
  options: ChainOptions = {},
): Promise<ChainResult<T>> {
  const attempts: Attempt[] = [];
  const calls: ModelCall[] = [];
  const promptVersion = options.promptVersion ?? null;
  for (const provider of providers) {
    const fallback = attempts.length > 0;
    const record = (outcome: ModelCall["outcome"], usage: Usage = {}) =>
      calls.push({
        provider: provider.name,
        model: provider.model,
        promptVersion,
        outcome,
        fallback,
        usage,
      });
    const recordError = (err: unknown) => {
      if (err instanceof HeldBackError) return;
      const limit = err instanceof HttpStatusError ? err.limit : {};
      calls.push({
        provider: provider.name,
        model: provider.model,
        promptVersion,
        outcome: "error",
        fallback,
        usage: {},
        failure: failureKind(err),
        ...(err instanceof HttpStatusError ? { status: err.status } : {}),
        ...(limit.retryAfterMs === undefined
          ? {}
          : { retryAfterSeconds: Math.ceil(limit.retryAfterMs / 1000) }),
        ...(limit.window === undefined ? {} : { limitWindow: limit.window }),
      });
    };
    const ask = async (msgs: readonly ChatMessage[]) => {
      const gate = options.gate;
      for (let again = false; ; again = true) {
        if (options.spend && !options.spend.allows(provider.price)) throw new OverBudgetError();
        if (gate && !(await gate.enter(provider.name))) throw new HeldBackError();
        try {
          const answer = await complete(provider, msgs, options);
          options.spend?.spent(provider.price, answer.usage);
          return answer;
        } catch (err) {
          recordError(err);
          if (!gate || !(err instanceof HttpStatusError) || err.status !== 429) throw err;
          const soon = gate.limited(provider.name, err.limit);
          if (!soon || again) throw err;
        }
      }
    };
    const done = (value: T, repaired: boolean): ChainResult<T> => ({
      value,
      provider: provider.name,
      model: provider.model,
      promptVersion,
      repaired,
      calls,
    });
    try {
      const first = await ask(messages);
      const v1 = validate(parseJson(first.content));
      record(v1.ok ? "ok" : "invalid", first.usage);
      if (v1.ok) return done(v1.value, false);
      const retry: ChatMessage[] = [
        ...messages,
        { role: "assistant", content: first.content },
        {
          role: "user",
          content: `Your previous output was invalid: ${v1.error}\nReturn only the corrected JSON.`,
        },
      ];
      const second = await ask(retry);
      const json2 = parseJson(second.content);
      const v2 = validate(json2);
      record(v2.ok ? "ok" : "invalid", second.usage);
      if (v2.ok) return done(v2.value, true);
      attempts.push({
        provider: provider.name,
        error: `invalid after repair: ${v2.error}`,
        kind: json2 === undefined ? "not-json" : "schema",
      });
    } catch (err) {
      attempts.push({
        provider: provider.name,
        error: err instanceof Error ? err.message : String(err),
        kind: failureKind(err),
        ...(err instanceof HttpStatusError ? { status: err.status } : {}),
      });
    }
  }
  throw new ChainExhaustedError(attempts, calls);
}

function count(value: unknown): number | undefined {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

export function readUsage(raw: unknown): Usage {
  if (typeof raw !== "object" || raw === null) return {};
  const u = raw as Record<string, unknown>;
  const out: Usage = {};
  const prompt = count(u.prompt_tokens);
  const completion = count(u.completion_tokens);
  const total = count(u.total_tokens);
  if (prompt !== undefined) out.promptTokens = prompt;
  if (completion !== undefined) out.completionTokens = completion;
  if (total !== undefined) out.totalTokens = total;
  return out;
}

function thinkingOff(baseUrl: string): Record<string, unknown> {
  const url = URL.parse(baseUrl);
  return url?.protocol === "workers-ai:" || url?.hostname === "api.cloudflare.com"
    ? { chat_template_kwargs: { enable_thinking: false, thinking: false } }
    : { thinking: { type: "disabled" } };
}

async function complete(
  provider: ResolvedProvider,
  messages: readonly ChatMessage[],
  options: ChainOptions,
): Promise<{ content: string; usage: Usage }> {
  const doFetch = options.fetch ?? fetch;
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (provider.apiKey) headers.authorization = `Bearer ${provider.apiKey}`;
  const res = await doFetch(`${provider.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: provider.model,
      messages,
      temperature: 0,
      ...(provider.thinking === "off" ? thinkingOff(provider.baseUrl) : {}),
    }),
    signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
  });
  if (res.status === 429) {
    const body = await res.text().catch(() => "");
    const fromBody = readRateLimitBody(body);
    const header = readRetryAfter(res.headers.get("retry-after"), Date.now());
    throw new HttpStatusError(429, {
      ...fromBody,
      ...(header === undefined ? {} : { retryAfterMs: header }),
    });
  }
  if (!res.ok) throw new HttpStatusError(res.status);
  const data = (await res.json()) as {
    choices?: { message?: { content?: unknown } }[];
    usage?: unknown;
  };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.length === 0) throw new EmptyCompletionError();
  return { content, usage: readUsage(data.usage) };
}

export interface DriverPrompts {
  assign?(input: AssignInput): ChatMessage[];
  summarize?(input: SummarizeInput): ChatMessage[];
  attend?(input: AttendInput): ChatMessage[];
  belong?(input: BelongInput): ChatMessage[];
  guide?(input: GuideInput): ChatMessage[];
  categorize?(input: CategorizeInput): ChatMessage[];
  launch?(input: LaunchNoteInput): ChatMessage[];
  versions?: {
    assign?: string;
    summarize?: string;
    attend?: string;
    belong?: string;
    guide?: string;
    categorize?: string;
    launch?: string;
  };
}

function contract<T>(
  safeParse: (
    raw: unknown,
  ) =>
    | { success: true; data: T }
    | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } },
): Validate<T> {
  return (raw) => {
    const parsed = safeParse(raw);
    return parsed.success
      ? { ok: true, value: parsed.data }
      : {
          ok: false,
          error: parsed.error.issues
            .map((i) => `${i.path.map(String).join(".") || "(root)"}: ${i.message}`)
            .join("; "),
        };
  };
}

const validAssign: Validate<AssignResult> = contract((raw) => AssignResultSchema.safeParse(raw));
const validSummarize: Validate<SummarizeResult> = contract((raw) =>
  SummarizeResultSchema.safeParse(raw),
);
const validAttend: Validate<AttentionResult> = contract((raw) =>
  AttentionResultSchema.safeParse(raw),
);
const validBelong: Validate<BelongResult> = contract((raw) => BelongResultSchema.safeParse(raw));
const validGuide: Validate<GuideResult> = contract((raw) => GuideResultSchema.safeParse(raw));
const validCategorize: Validate<CategorizeResult> = contract((raw) =>
  CategorizeResultSchema.safeParse(raw),
);
const validLaunch: Validate<LaunchNoteResult> = contract((raw) =>
  LaunchNoteResultSchema.safeParse(raw),
);

export function chainDriver(
  providers: readonly ResolvedProvider[],
  prompts: DriverPrompts,
  options: ChainOptions = {},
): ModelDriver {
  const versioned = (version: string | undefined): ChainOptions =>
    version === undefined ? options : { ...options, promptVersion: version };
  const missing = (task: string) => Promise.reject(new Error(`no ${task} prompt`));
  const attend = prompts.attend;
  const belong = prompts.belong;
  const guide = prompts.guide;
  const categorize = prompts.categorize;
  const launch = prompts.launch;
  return {
    assign: (input) =>
      prompts.assign
        ? callChain(
            providers,
            prompts.assign(input),
            validAssign,
            versioned(prompts.versions?.assign),
          )
        : missing("assign"),
    summarize: (input) =>
      prompts.summarize
        ? callChain(
            providers,
            prompts.summarize(input),
            validSummarize,
            versioned(prompts.versions?.summarize),
          )
        : missing("summarize"),
    ...(attend
      ? {
          attend: (input: AttendInput) =>
            callChain(providers, attend(input), validAttend, versioned(prompts.versions?.attend)),
        }
      : {}),
    ...(belong
      ? {
          belong: (input: BelongInput) =>
            callChain(providers, belong(input), validBelong, versioned(prompts.versions?.belong)),
        }
      : {}),
    ...(guide
      ? {
          guide: (input: GuideInput) =>
            callChain(providers, guide(input), validGuide, versioned(prompts.versions?.guide)),
        }
      : {}),
    ...(categorize
      ? {
          categorize: (input: CategorizeInput) =>
            callChain(
              providers,
              categorize(input),
              validCategorize,
              versioned(prompts.versions?.categorize),
            ),
        }
      : {}),
    ...(launch
      ? {
          launch: (input: LaunchNoteInput) =>
            callChain(providers, launch(input), validLaunch, versioned(prompts.versions?.launch)),
        }
      : {}),
  };
}

export function driverPrompts(prompts: Prompts): DriverPrompts {
  const versions: NonNullable<DriverPrompts["versions"]> = {};
  const out: DriverPrompts = { versions };
  if (prompts.assign) {
    const p = prompts.assign;
    out.assign = (input) => p.messages(input);
    versions.assign = p.version;
  }
  if (prompts.summarize) {
    const p = prompts.summarize;
    out.summarize = (input) => p.messages(input);
    versions.summarize = p.version;
  }
  if (prompts.attend) {
    const p = prompts.attend;
    out.attend = (input) => p.messages(input);
    versions.attend = p.version;
  }
  if (prompts.belong) {
    const p = prompts.belong;
    out.belong = (input) => p.messages(input);
    versions.belong = p.version;
  }
  if (prompts.guide) {
    const p = prompts.guide;
    out.guide = (input) => p.messages(input);
    versions.guide = p.version;
  }
  if (prompts.categorize) {
    const p = prompts.categorize;
    out.categorize = (input) => p.messages(input);
    versions.categorize = p.version;
  }
  if (prompts.launch) {
    const p = prompts.launch;
    out.launch = (input) => p.messages(input);
    versions.launch = p.version;
  }
  return out;
}

export function parseJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = (fenced?.[1] ?? text).trim();
  try {
    return JSON.parse(candidate);
  } catch {
    return undefined;
  }
}

export * from "./belong-prompt.ts";
export * from "./budget.ts";
export * from "./categorize-prompt.ts";
export * from "./driver.ts";
export * from "./fake.ts";
export * from "./guide-prompt.ts";
export * from "./launch-prompt.ts";
export * from "./prompts.ts";
export * from "./summarize-prompt.ts";
