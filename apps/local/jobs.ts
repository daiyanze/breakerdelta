import {
  type AssignInput,
  type ChainExhaustedError,
  chainDriver,
  driverPrompts,
  type ModelDriver,
  PROMPTS,
  type SummarizeInput,
} from "@bd/judge";
import { agentEnv, bridgeConfig, isClaudeCommand, startBridge } from "./bridge.ts";

export type FailureCode = "timeout" | "cli-exit" | "invalid";

export interface RunnerConfig {
  url: string;
  token: string;
  access: { id: string; secret: string } | null;
  pollMs: number;
  model: string;
}

const REQUEST_MS = 30_000;

const JOB_ID = /^[ja][0-9a-f]{24}$/;

export const MAX_CALL_SECONDS = 280;

const MODEL_NAME = /^[A-Za-z0-9._:/-]{1,64}$/;

export function runnerConfig(env: Readonly<Record<string, string | undefined>>): RunnerConfig {
  const url = (env.BD_JOBS_URL ?? "").replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(
      "BD_JOBS_URL must be the pipeline's origin, e.g. https://bd-pipeline.example.workers.dev",
    );
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
  if (parsed.protocol !== "https:" && !(local && parsed.protocol === "http:")) {
    throw new Error(
      "BD_JOBS_URL must use https (http only for localhost): the token travels with it",
    );
  }
  if (!env.BD_JOBS_TOKEN)
    throw new Error("BD_JOBS_TOKEN must be set to the pipeline's BD_JOBS_TOKEN");
  const id = env.BD_JOBS_ACCESS_ID ?? "";
  const secret = env.BD_JOBS_ACCESS_SECRET ?? "";
  if ((id === "") !== (secret === "")) {
    throw new Error("BD_JOBS_ACCESS_ID and BD_JOBS_ACCESS_SECRET go together: set both or neither");
  }
  const raw = env.BD_JOBS_POLL_SECONDS ?? "60";
  const seconds = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!(seconds >= 10 && seconds <= 600)) {
    throw new Error(`BD_JOBS_POLL_SECONDS must be a whole number from 10 to 600, not "${raw}"`);
  }
  const model = env.BD_JOBS_MODEL ?? "claude-code";
  if (!MODEL_NAME.test(model)) {
    throw new Error("BD_JOBS_MODEL must be letters, digits and . _ : / - (at most 64)");
  }
  return {
    url: parsed.origin,
    token: env.BD_JOBS_TOKEN,
    access: id === "" ? null : { id, secret },
    pollMs: seconds * 1000,
    model,
  };
}

export function runnerBridge(env: Readonly<Record<string, string | undefined>>) {
  const config = bridgeConfig(env);
  if (config === null)
    throw new Error("BD_BRIDGE_COMMAND must be set: the agent CLI the runner calls");
  if (config.timeoutMs > MAX_CALL_SECONDS * 1000) {
    throw new Error(
      `BD_BRIDGE_TIMEOUT_SECONDS must be at most ${MAX_CALL_SECONDS} for the runner: a call and its retry must end well before a job expires`,
    );
  }
  if (!isClaudeCommand(config.command)) {
    throw new Error(
      "the runner takes only a claude command for now: it cannot check another CLI's tool-less flags (ADR 0025)",
    );
  }
  return config;
}

export function failureCode(err: unknown): FailureCode {
  const attempts = (err as Partial<ChainExhaustedError> | null)?.attempts;
  if (!Array.isArray(attempts) || attempts.length === 0) return "cli-exit";
  const last = attempts[attempts.length - 1];
  if (last?.kind === "not-json" || last?.kind === "schema") return "invalid";
  if (last?.kind === "timeout" || last?.status === 504) return "timeout";
  return "cli-exit";
}

interface Job {
  id: string;
  task: string;
  promptVersion: string | null;
  expiresAt?: number;
  request: SummarizeInput | AssignInput;
}

export interface PollResult {
  reached: boolean;
  outdated?: string | null;
  answered: number;
  failed: number;
  refused: number;
  skipped?: number;
}

export interface RunnerDeps {
  config: RunnerConfig;
  driver: Pick<ModelDriver, "summarize"> & Partial<Pick<ModelDriver, "assign">>;
  promptVersion: string | null;
  assignPromptVersion?: string | null;
  callMs?: number;
  now?: () => number;
  fetch?: typeof fetch;
  log?: (line: string) => void;
}

export async function pollOnce(deps: RunnerDeps): Promise<PollResult> {
  const { config } = deps;
  const doFetch = deps.fetch ?? fetch;
  const log = deps.log ?? ((line: string) => console.log(line));
  const headers: Record<string, string> = { authorization: `Bearer ${config.token}` };
  if (config.access) {
    headers["cf-access-client-id"] = config.access.id;
    headers["cf-access-client-secret"] = config.access.secret;
  }
  const result: PollResult = { reached: false, answered: 0, failed: 0, refused: 0 };
  let body: { promptVersion?: string | null; jobs?: Job[] };
  try {
    const res = await doFetch(
      `${config.url}/__jobs?prompt=${encodeURIComponent(deps.promptVersion ?? "")}${
        deps.assignPromptVersion && deps.driver.assign
          ? `&assign=${encodeURIComponent(deps.assignPromptVersion)}`
          : ""
      }`,
      { headers, redirect: "manual", signal: AbortSignal.timeout(REQUEST_MS) },
    );
    if (res.status !== 200) {
      log(
        `[jobs] the pipeline answered ${res.status}: check BD_JOBS_URL, BD_JOBS_TOKEN and the Access token`,
      );
      return result;
    }
    body = (await res.json()) as typeof body;
  } catch {
    log("[jobs] the pipeline could not be reached");
    return result;
  }
  if (body === null || typeof body !== "object" || !Array.isArray(body.jobs ?? [])) {
    log("[jobs] the pipeline's answer was not a job list");
    return result;
  }
  result.reached = true;
  if ((body.promptVersion ?? null) !== deps.promptVersion) {
    result.outdated = body.promptVersion ?? null;
    log(
      `[jobs] this checkout's summarize prompt is ${deps.promptVersion}, the pipeline's is ${body.promptVersion}: run the same version as the pipeline`,
    );
    return result;
  }
  const now = deps.now ?? Date.now;
  for (const job of body.jobs ?? []) {
    if (job === null || typeof job !== "object" || typeof job.id !== "string") continue;
    if (!JOB_ID.test(job.id) || job.request === null || typeof job.request !== "object") continue;
    const assign = deps.driver.assign;
    const isSummarize = job.task === "summarize" && job.promptVersion === deps.promptVersion;
    const isAssign =
      job.task === "assign" &&
      assign !== undefined &&
      deps.assignPromptVersion != null &&
      job.promptVersion === deps.assignPromptVersion;
    if (!isSummarize && !isAssign) continue;
    if (typeof job.expiresAt === "number" && job.expiresAt - now() < (deps.callMs ?? 0)) {
      result.skipped = (result.skipped ?? 0) + 1;
      log(`[jobs] ${job.id}: skipped, it expires before a call could end`);
      continue;
    }
    let posted: { answer: unknown; model: string } | { failed: FailureCode };
    try {
      const answer = isAssign
        ? await (assign as ModelDriver["assign"])(job.request as AssignInput)
        : await deps.driver.summarize(job.request as SummarizeInput);
      posted = { answer: answer.value, model: config.model };
    } catch (err) {
      posted = { failed: failureCode(err) };
    }
    let status = 0;
    try {
      const res = await doFetch(`${config.url}/__jobs/${encodeURIComponent(job.id)}`, {
        method: "POST",
        headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify(posted),
        redirect: "manual",
        signal: AbortSignal.timeout(REQUEST_MS),
      });
      status = res.status;
    } catch {
      status = 0;
    }
    if (status === 200 && "answer" in posted) result.answered++;
    else if (status === 200) result.failed++;
    else result.refused++;
    log(
      `[jobs] ${job.id}: ${"answer" in posted ? "answered" : posted.failed}, posted ${status || "unreachable"}`,
    );
  }
  return result;
}

async function main() {
  const env = process.env;
  const once = process.argv.includes("--once");
  let config: RunnerConfig;
  let bridgeConf: ReturnType<typeof runnerBridge>;
  try {
    if (env.CLAUDECODE) throw new Error("run it from your own terminal, not inside a coding agent");
    config = runnerConfig(env);
    bridgeConf = runnerBridge(env);
  } catch (err) {
    console.error(`[jobs] not starting: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(2);
  }
  const bridge = startBridge({
    command: bridgeConf.command,
    port: 0,
    timeoutMs: bridgeConf.timeoutMs,
    env: agentEnv(env, bridgeConf.passEnv),
    log: () => {},
  });
  const prompts = driverPrompts(PROMPTS);
  const driver = chainDriver(
    [{ name: "bridge", baseUrl: `${bridge.url}/v1`, model: config.model }],
    prompts,
    { timeoutMs: bridgeConf.timeoutMs + 10_000 },
  );
  const deps: RunnerDeps = {
    config,
    driver,
    promptVersion: prompts.versions?.summarize ?? null,
    assignPromptVersion: prompts.versions?.assign ?? null,
    callMs: 2 * (bridgeConf.timeoutMs + 10_000),
  };
  console.log(`[jobs] polling ${config.url} every ${config.pollMs / 1000}s`);
  const stop = async (code: number) => {
    await bridge.stop();
    process.exit(code);
  };
  process.on("SIGINT", () => void stop(0));
  process.on("SIGTERM", () => void stop(0));
  for (;;) {
    let result: PollResult = { reached: false, answered: 0, failed: 0, refused: 0 };
    try {
      result = await pollOnce(deps);
    } catch {
      console.log("[jobs] a poll failed; trying again at the next one");
    }
    if (once) await stop(result.reached && result.outdated === undefined ? 0 : 1);
    await Bun.sleep(config.pollMs);
  }
}

if (import.meta.main) await main();
