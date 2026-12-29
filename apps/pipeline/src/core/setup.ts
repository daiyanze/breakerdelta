import {
  DEFAULT_ASSIGN_PROVIDERS,
  DEFAULT_SUMMARIZE_PROVIDERS,
  type Provider,
  QUEUE_URL,
  type Settings,
  SettingsSchema,
  WORKERS_AI_BINDING_URL,
} from "@bd/contracts";
import { type Db, deskAudit, setupSteps, sourceGroups } from "@bd/db";
import { ChainExhaustedError, callChain, type ResolvedProvider } from "@bd/judge";
import type {
  Clock,
  Database,
  DeskChainStatus,
  DeskEditor,
  DeskNameResult,
  DeskScanStart,
  DeskSettingsResult,
  DeskSetup,
  DeskSetupFailure,
  DeskSetupPreset,
  DeskSummariesChoice,
  DeskSummariesResult,
  KeyStore,
} from "@bd/ports";
import { eq } from "drizzle-orm";
import { LAUNCH_GROUPS } from "../sources/launch-groups.ts";
import { readSourceGroups } from "./desk-reads.ts";
import { changeDeskSettings, readDeskSettings } from "./desk-settings.ts";
import { type ProviderKeyHosts, resolveProviders, type SecretReader } from "./model.ts";
import { peekSettings } from "./settings.ts";
import { syncSources } from "./sources.ts";

const PROJECT_NAMES: readonly string[] = [SettingsSchema.parse({}).siteName, "浪尖", "波頭"];

const bare = (name: string) =>
  name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

const BARE_PROJECT_NAMES = new Set(PROJECT_NAMES.map(bare));

export const isProjectName = (name: string): boolean => BARE_PROJECT_NAMES.has(bare(name));

export interface SetupPorts {
  keys: KeyStore;
  secret: SecretReader;
  modelFetch: typeof fetch;
  startRun: () => void;
  localModel: { baseUrl: string; model: string } | null;
  providerKeyHosts?: ProviderKeyHosts;
  workersAi?: boolean;
}

export const NO_SETUP: SetupPorts = {
  keys: { kind: "secret", put: async () => {} },
  secret: () => undefined,
  modelFetch: fetch,
  startRun: () => {},
  localModel: null,
};

type Preset = DeskSetupPreset &
  ({ provider: Provider } | { chains: { assign: Provider[]; summarize: Provider[] } });

const defaultChains = () => ({
  assign: DEFAULT_ASSIGN_PROVIDERS.map((p) => ({ ...p })),
  summarize: DEFAULT_SUMMARIZE_PROVIDERS.map((p) => ({ ...p })),
});

const keyRefsOf = (providers: readonly Provider[]): string[] => [
  ...new Set(providers.flatMap((p) => (p.apiKeyRef === undefined ? [] : [p.apiKeyRef]))),
];

function defaultChainsPatch(current: Pick<Settings, "summarizeProviders" | "assignProviders">) {
  const { assign, summarize } = defaultChains();
  const queue = current.summarizeProviders[0];
  const assignQueue = current.assignProviders[0];
  return {
    assignProviders: assignQueue?.baseUrl === QUEUE_URL ? [assignQueue, ...assign] : assign,
    summarizeProviders: queue?.baseUrl === QUEUE_URL ? [queue, ...summarize] : summarize,
  };
}

function presets(local: SetupPorts["localModel"]): Preset[] {
  const chains = defaultChains();
  const list: Preset[] = [
    {
      id: "recommended",
      name: null,
      keyRef: null,
      keyRefs: keyRefsOf([...chains.assign, ...chains.summarize]),
      chains,
    },
    {
      id: "anthropic",
      name: "Anthropic",
      keyRef: "SUMMARY_KEY_ANTHROPIC",
      provider: {
        name: "Anthropic",
        baseUrl: "https://api.anthropic.com/v1/",
        apiKeyRef: "SUMMARY_KEY_ANTHROPIC",
        model: "claude-sonnet-5-5",
      },
    },
    {
      id: "openai",
      name: "OpenAI",
      keyRef: "SUMMARY_KEY_OPENAI",
      provider: {
        name: "OpenAI",
        baseUrl: "https://api.openai.com/v1/",
        apiKeyRef: "SUMMARY_KEY_OPENAI",
        model: "gpt-5",
      },
    },
  ];
  if (local !== null) {
    list.push({
      id: "local",
      name: null,
      keyRef: null,
      provider: { name: "Local model", baseUrl: local.baseUrl, model: local.model },
    });
  }
  return list;
}

const publicPreset = (preset: Preset): DeskSetupPreset => {
  const { id, name, keyRef, keyRefs } = preset;
  return { id, name, keyRef, ...(keyRefs === undefined ? {} : { keyRefs }) };
};

export const STARTER_GROUPS: readonly string[] = [
  "official_blogs",
  "github",
  "hackernews",
  "huggingface",
  "arxiv",
  "producthunt",
  "gh_releases",
  "tech_media",
];

const TEST_MESSAGES = [
  { role: "system" as const, content: 'Reply with exactly {"ok":true}.' },
  { role: "user" as const, content: "Test." },
];
const TEST_TIMEOUT_MS = 30_000;

function failureOf(err: unknown): DeskSetupFailure | null {
  if (!(err instanceof ChainExhaustedError)) return "no_answer";
  const last = err.attempts[err.attempts.length - 1];
  if (!last) return "no_answer";
  if (last.kind === "not-json" || last.kind === "schema" || last.kind === "empty") return null;
  if (last.status === 401 || last.status === 403) return "wrong_key";
  if (last.status === 402 || last.status === 429) return "no_credit";
  if (last.status === 404) return "no_answer";
  if (last.kind === "http-4xx") return "wrong_key";
  return "no_answer";
}

async function testProvider(
  ports: SetupPorts,
  clock: Clock,
  provider: ResolvedProvider,
): Promise<{ ok: true; ms: number } | { ok: false; reason: DeskSetupFailure }> {
  const started = clock.now();
  try {
    await callChain([provider], TEST_MESSAGES, (raw) => ({ ok: true, value: raw }), {
      fetch: ports.modelFetch,
      timeoutMs: TEST_TIMEOUT_MS,
    });
  } catch (err) {
    const reason = failureOf(err);
    if (reason !== null) return { ok: false, reason };
  }
  return { ok: true, ms: Math.max(0, clock.now() - started) };
}

async function audit(
  db: Db,
  editor: DeskEditor,
  action: string,
  at: number,
  detail: Record<string, unknown>,
) {
  await db.insert(deskAudit).values({
    editor: editor.id,
    method: editor.method,
    action,
    detail: JSON.stringify(detail),
    at,
  });
}

const LAST_RUN = `SELECT status FROM runs ORDER BY started_at DESC LIMIT 1`;
const ANY_DONE = `SELECT 1 AS done FROM runs WHERE status = 'done' LIMIT 1`;

export function createSetup(
  database: Database,
  db: Db,
  clock: Clock,
  ports: SetupPorts,
): {
  setup(): Promise<DeskSetup>;
  setupName(editor: DeskEditor, name: string): Promise<DeskNameResult>;
  setupSummaries(editor: DeskEditor, choice: DeskSummariesChoice): Promise<DeskSummariesResult>;
  useDefaultChains(editor: DeskEditor, version: string): Promise<DeskSettingsResult>;
  setupSources(editor: DeskEditor, enabled: readonly string[]): Promise<{ kind: "ok" }>;
  startScan(editor: DeskEditor): Promise<DeskScanStart>;
} {
  const list = () => presets(ports.localModel);

  const resolve = (chain: readonly Provider[]) =>
    resolveProviders(chain, ports.secret, ports.providerKeyHosts ?? {}, ports.workersAi ?? false);

  function chainStatus(task: DeskChainStatus["task"], chain: readonly Provider[]): DeskChainStatus {
    const queue = chain[0]?.baseUrl === QUEUE_URL ? 1 : 0;
    return { task, providers: chain.length, usable: resolve(chain).length + queue };
  }

  async function firstScan(): Promise<DeskSetup["firstScan"]> {
    if (await database.first(ANY_DONE)) return "done";
    const last = await database.first<{ status: string }>(LAST_RUN);
    if (last === null) return "none";
    return last.status === "running" ? "running" : "failed";
  }

  async function record(
    step: "summaries" | "sources" | "scan",
    choice: string | null,
    editor: DeskEditor,
  ) {
    const at = clock.now();
    await db
      .insert(setupSteps)
      .values({ step, choice, editor: editor.id, at })
      .onConflictDoUpdate({ target: setupSteps.step, set: { choice, editor: editor.id, at } });
  }

  async function useDefaults(editor: DeskEditor, version: string) {
    const { current } = await readDeskSettings(db);
    return changeDeskSettings(db, clock.now(), editor, defaultChainsPatch(current), version);
  }

  async function useProvider(editor: DeskEditor, provider: Provider | null) {
    const chain = provider === null ? [] : [provider];
    const { version } = await readDeskSettings(db);
    await changeDeskSettings(
      db,
      clock.now(),
      editor,
      { assignProviders: chain, summarizeProviders: chain },
      version,
    );
  }

  async function useRecommended(
    editor: DeskEditor,
    id: string,
    chains: { assign: Provider[]; summarize: Provider[] },
  ): Promise<DeskSummariesResult> {
    const seen = new Set<string>();
    const callable = resolve([...chains.assign, ...chains.summarize]).filter((p) => {
      const k = `${p.baseUrl} ${p.model}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    if (callable.length === 0) return { kind: "failed", reason: "no_key" };
    let ms = 0;
    const tested: { name: string; ok: boolean; reason?: DeskSetupFailure }[] = [];
    let failed: DeskSetupFailure | null = null;
    for (const p of callable) {
      if (p.baseUrl === WORKERS_AI_BINDING_URL) continue;
      const result = await testProvider(ports, clock, p);
      tested.push({ name: p.name, ok: result.ok, ...(result.ok ? {} : { reason: result.reason }) });
      if (!result.ok) {
        failed = result.reason;
        break;
      }
      ms += result.ms;
    }
    await audit(db, editor, "setup_key_test", clock.now(), {
      preset: id,
      ok: failed === null,
      tested,
    });
    if (failed !== null) return { kind: "failed", reason: failed };
    const { version } = await readDeskSettings(db);
    await useDefaults(editor, version);
    await record("summaries", id, editor);
    await audit(db, editor, "setup_summaries", clock.now(), { preset: id });
    return { kind: "ok", ms };
  }

  return {
    async setup(): Promise<DeskSetup> {
      const rows = await db.select().from(setupSteps).all();
      const row = (step: string) => rows.find((r) => r.step === step) ?? null;
      const sources = row("sources");
      const scan = await firstScan();
      const groups = await readSourceGroups(database);
      const settingsNow = await peekSettings(db);
      const chains = [
        chainStatus("assign", settingsNow.assignProviders),
        chainStatus("summarize", settingsNow.summarizeProviders),
      ];
      const made = row("summaries");
      const summaries =
        made !== null
          ? { choice: made.choice ?? "none" }
          : (chains[1]?.usable ?? 0) > 0
            ? { choice: "settings" }
            : null;
      return {
        finished:
          row("finished") !== null || (summaries !== null && sources !== null && scan === "done"),
        name: isProjectName(settingsNow.siteName) ? null : settingsNow.siteName,
        summaries,
        chains,
        sources: sources !== null,
        firstScan: scan,
        keys: ports.keys.kind,
        presets: list().map(publicPreset),
        groups: (groups.length > 0
          ? groups
          : LAUNCH_GROUPS.map((g) => ({
              id: g.id,
              name: g.name,
              enabled: true,
              minIntervalMinutes: g.minIntervalMinutes,
            }))
        ).map((g) => (sources !== null ? g : { ...g, enabled: STARTER_GROUPS.includes(g.id) })),
      };
    },

    async setupName(editor, name): Promise<DeskNameResult> {
      const siteName = name.trim();
      if (siteName === "") return { kind: "refused", reason: "empty" };
      if (isProjectName(siteName)) return { kind: "refused", reason: "reserved" };
      const { version } = await readDeskSettings(db);
      const saved = await changeDeskSettings(db, clock.now(), editor, { siteName }, version);
      if (saved.kind === "invalid") return { kind: "refused", reason: "long" };
      if (saved.kind === "conflict") throw new Error("settings changed while setup named the site");
      await audit(db, editor, "setup_name", clock.now(), { siteName });
      return { kind: "ok" };
    },

    async setupSummaries(editor, choice): Promise<DeskSummariesResult> {
      if (choice.preset === "none") {
        await useProvider(editor, null);
        await record("summaries", "none", editor);
        await audit(db, editor, "setup_summaries", clock.now(), { preset: "none" });
        return { kind: "skipped" };
      }
      const preset = list().find((p) => p.id === choice.preset);
      if (!preset) return { kind: "unknown" };
      if ("chains" in preset) return await useRecommended(editor, preset.id, preset.chains);
      const { provider } = preset;
      const typed = choice.key?.trim() ?? "";
      let apiKey: string | undefined;
      if (provider.apiKeyRef !== undefined) {
        apiKey =
          ports.keys.kind === "file" && typed !== ""
            ? typed
            : ports.secret(provider.apiKeyRef)?.trim();
        if (!apiKey) return { kind: "failed", reason: "no_key" };
      }
      const resolved: ResolvedProvider = {
        name: provider.name,
        baseUrl: provider.baseUrl,
        model: provider.model,
        ...(apiKey === undefined ? {} : { apiKey }),
      };
      const tested = await testProvider(ports, clock, resolved);
      await audit(db, editor, "setup_key_test", clock.now(), {
        preset: preset.id,
        ok: tested.ok,
        ...(tested.ok ? {} : { reason: tested.reason }),
      });
      if (!tested.ok) return { kind: "failed", reason: tested.reason };
      if (provider.apiKeyRef !== undefined && ports.keys.kind === "file" && typed !== "") {
        await ports.keys.put(provider.apiKeyRef, typed);
      }
      await useProvider(editor, provider);
      await record("summaries", preset.id, editor);
      await audit(db, editor, "setup_summaries", clock.now(), { preset: preset.id });
      return { kind: "ok", ms: tested.ms };
    },

    useDefaultChains: (editor, version) => useDefaults(editor, version),

    async setupSources(editor, enabled) {
      const now = clock.now();
      await syncSources(db, LAUNCH_GROUPS, now);
      const on = new Set(enabled);
      const groups = await readSourceGroups(database);
      const changed: string[] = [];
      for (const g of groups) {
        const want = on.has(g.id);
        if (g.enabled === want) continue;
        await db.update(sourceGroups).set({ enabled: want }).where(eq(sourceGroups.id, g.id));
        changed.push(g.id);
      }
      await record("sources", null, editor);
      await audit(db, editor, "setup_sources", now, {
        enabled: groups.filter((g) => on.has(g.id)).map((g) => g.id),
        changed,
      });
      return { kind: "ok" };
    },

    async startScan(editor): Promise<DeskScanStart> {
      const scan = await firstScan();
      if (scan === "done") return { kind: "done" };
      if (scan === "running") return { kind: "running" };
      await record("scan", null, editor);
      await audit(db, editor, "setup_scan", clock.now(), {});
      ports.startRun();
      return { kind: "started" };
    },
  };
}

const GATE = `SELECT
  (SELECT COUNT(*) FROM setup_steps WHERE step IN ('finished', 'scan')) AS released,
  (SELECT COUNT(*) FROM runs) AS runs,
  (SELECT choice FROM setup_steps WHERE step = 'summaries') AS summaries`;

export async function setupGate(
  database: Database,
  summarizers = 0,
): Promise<{ hold: boolean; titlesOnly: boolean }> {
  const row = await database.first<{ released: number; runs: number; summaries: string | null }>(
    GATE,
  );
  return {
    hold: Number(row?.released ?? 0) === 0 && Number(row?.runs ?? 0) === 0,
    titlesOnly: row?.summaries === "none" && summarizers === 0,
  };
}
