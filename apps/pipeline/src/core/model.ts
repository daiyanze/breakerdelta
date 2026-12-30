import type { Provider, Settings } from "@bd/contracts";
import {
  type ChainOptions,
  chainDriver,
  type DriverPrompts,
  fakeDriver,
  type ModelDriver,
  providerGate,
  type ResolvedProvider,
  spendGuard,
} from "@bd/judge";
import {
  isWorkersAiBinding,
  usesWorkersAiScheme,
  type WorkersAi,
  withWorkersAi,
} from "./workers-ai.ts";

export const MODEL_DRIVERS = ["fake"] as const;
export type ModelDriverName = (typeof MODEL_DRIVERS)[number];

export function parseModelDriver(value: string | undefined): ModelDriverName | null {
  if (value === undefined || value === "") return null;
  if ((MODEL_DRIVERS as readonly string[]).includes(value)) return value as ModelDriverName;
  throw new Error(`MODEL_DRIVER must be unset or one of: ${MODEL_DRIVERS.join(", ")}`);
}

export type SecretReader = (name: string) => string | undefined;

export function stringVars(vars: Readonly<Record<string, unknown>>): SecretReader {
  return (name) => {
    const value = Object.hasOwn(vars, name) ? vars[name] : undefined;
    return typeof value === "string" && value !== "" ? value : undefined;
  };
}

export interface RunModel {
  assign: ModelDriver | null;
  attend?: ModelDriver | null;
  belong?: ModelDriver | null;
  summarize: ModelDriver | null;
  guide?: ModelDriver | null;
  categorize?: ModelDriver | null;
  launch?: ModelDriver | null;
}

export function noModelDriver(): ModelDriver {
  const fail = async (): Promise<never> => {
    throw new Error("no model");
  };
  return {
    assign: fail,
    attend: fail,
    belong: fail,
    summarize: fail,
    guide: fail,
    categorize: fail,
    launch: fail,
  };
}

// biome-ignore lint/suspicious/noControlCharactersInRegex: matching them is the point.
const CONTROL = /[\u0000-\u001f\u007f]/;

export type ProviderKeyHosts = Readonly<Record<string, readonly string[]>>;

export const PROVIDER_KEY_HOSTS: ProviderKeyHosts = {
  CF_AI_TOKEN: ["api.cloudflare.com"],
  GROQ_API_KEY: ["api.groq.com"],
  GEMINI_API_KEY: ["generativelanguage.googleapis.com"],
  DEEPSEEK_API_KEY: ["api.deepseek.com"],
};

const NEVER_KEYS = /^(PROBE_TOKEN|REPORT_TOKEN|DESK_.*|CLOUDFLARE_.*|BD_.*|MODEL_DRIVER)$/;

export function parseProviderKeyHosts(value: string | undefined): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const pair of (value ?? "").split(",")) {
    const m = /^\s*([A-Z][A-Z0-9_]*)=([A-Za-z0-9.-]+)\s*$/.exec(pair);
    if (m?.[1] && m[2] && !NEVER_KEYS.test(m[1]))
      out[m[1]] = [...(out[m[1]] ?? []), m[2].toLowerCase()];
  }
  return out;
}

function keyAllowed(ref: string, baseUrl: string, extra: ProviderKeyHosts): boolean {
  if (NEVER_KEYS.test(ref)) return false;
  const hosts = [
    ...(Object.hasOwn(PROVIDER_KEY_HOSTS, ref) ? (PROVIDER_KEY_HOSTS[ref] ?? []) : []),
    ...(Object.hasOwn(extra, ref) ? (extra[ref] ?? []) : []),
  ];
  if (hosts.length === 0) return false;
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    url.username === "" &&
    url.password === "" &&
    hosts.includes(url.hostname)
  );
}

export function resolveProviders(
  providers: readonly Provider[],
  secret: SecretReader,
  providerKeyHosts: ProviderKeyHosts = {},
  workersAi = false,
): ResolvedProvider[] {
  const out: ResolvedProvider[] = [];
  for (const p of providers) {
    const base: ResolvedProvider = {
      name: p.name,
      baseUrl: p.baseUrl,
      model: p.model,
      ...(p.thinking ? { thinking: p.thinking } : {}),
      ...(p.price ? { price: p.price } : {}),
    };
    if (/^queue:/i.test(p.baseUrl)) continue;
    if (usesWorkersAiScheme(p.baseUrl)) {
      if (workersAi && p.apiKeyRef === undefined && isWorkersAiBinding(p.baseUrl)) out.push(base);
      continue;
    }
    if (p.apiKeyRef === undefined) {
      out.push(base);
      continue;
    }
    if (!keyAllowed(p.apiKeyRef, p.baseUrl, providerKeyHosts)) continue;
    const apiKey = secret(p.apiKeyRef)?.trim();
    if (apiKey && !CONTROL.test(apiKey)) out.push({ ...base, apiKey });
  }
  return out;
}

export function runModel(
  name: ModelDriverName | null,
  settings: Pick<Settings, "assignProviders" | "summarizeProviders"> &
    Partial<
      Pick<
        Settings,
        | "modelTimeoutSeconds"
        | "modelSpacingSeconds"
        | "modelWaitSeconds"
        | "modelWaitBudgetSeconds"
      >
    >,
  secret: SecretReader,
  fetch: typeof globalThis.fetch,
  prompts: DriverPrompts | null = null,
  providerKeyHosts: ProviderKeyHosts = {},
  workersAi: WorkersAi | null = null,
  allowance: number | null = null,
): RunModel {
  if (name === "fake") {
    const fake = fakeDriver();
    return {
      assign: fake,
      attend: fake,
      belong: fake,
      summarize: fake,
      guide: fake,
      categorize: fake,
      launch: fake,
    };
  }
  const usable = (providers: readonly Provider[], prompted: boolean) =>
    prompts !== null && prompted && providers.length > 0;
  const bound = workersAi !== null;
  const modelFetch = workersAi ? withWorkersAi(fetch, workersAi) : fetch;
  const timeoutMs =
    settings.modelTimeoutSeconds === undefined ? undefined : settings.modelTimeoutSeconds * 1000;
  const gate =
    settings.modelWaitBudgetSeconds === undefined
      ? undefined
      : providerGate({
          spacingMs: (settings.modelSpacingSeconds ?? 0) * 1000,
          maxWaitMs: (settings.modelWaitSeconds ?? 0) * 1000,
          budgetMs: settings.modelWaitBudgetSeconds * 1000,
        });
  const options: ChainOptions = {
    fetch: modelFetch,
    ...(timeoutMs === undefined ? {} : { timeoutMs }),
    ...(gate === undefined ? {} : { gate }),
    ...(allowance === null ? {} : { spend: spendGuard(allowance) }),
  };
  const chain = (providers: readonly Provider[], prompted: boolean) => {
    if (prompts === null || !usable(providers, prompted)) return null;
    const resolved = resolveProviders(providers, secret, providerKeyHosts, bound);
    return resolved.length > 0 ? chainDriver(resolved, prompts, options) : null;
  };
  return {
    assign: chain(settings.assignProviders, prompts?.assign !== undefined),
    attend: chain(settings.assignProviders, prompts?.attend !== undefined),
    belong: chain(settings.assignProviders, prompts?.belong !== undefined),
    summarize: chain(settings.summarizeProviders, prompts?.summarize !== undefined),
    guide: chain(settings.summarizeProviders, prompts?.guide !== undefined),
    categorize: chain(settings.summarizeProviders, prompts?.categorize !== undefined),
    launch: chain(settings.summarizeProviders, prompts?.launch !== undefined),
  };
}
