import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

export const BRIDGE_HOST = "127.0.0.1";

export interface BridgeOptions {
  command: readonly string[];
  port: number;
  timeoutMs: number;
  env?: Record<string, string>;
  log?: (line: string) => void;
}

export interface Bridge {
  url: string;
  port: number;
  stop(): Promise<void>;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
}

export function parseCommand(value: string): string[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('BD_BRIDGE_COMMAND must be a JSON array of strings, e.g. ["claude", "-p"]');
  }
  if (
    !Array.isArray(parsed) ||
    parsed.length === 0 ||
    !parsed.every((a) => typeof a === "string") ||
    parsed[0] === ""
  ) {
    throw new Error("BD_BRIDGE_COMMAND must be a non-empty JSON array of strings");
  }
  return parsed;
}

export const CLAUDE_TOOLLESS: readonly string[] = [
  "claude",
  "--print",
  "--tools",
  "",
  "--strict-mcp-config",
  "--setting-sources",
  "",
  "--disable-slash-commands",
  "--no-session-persistence",
];

const CLAUDE_FLAGS: readonly { names: readonly string[]; empty?: true; required: boolean }[] = [
  { names: ["-p", "--print"], required: true },
  { names: ["--tools"], empty: true, required: true },
  { names: ["--strict-mcp-config"], required: true },
  { names: ["--setting-sources"], empty: true, required: true },
  { names: ["--disable-slash-commands"], required: true },
  { names: ["--no-session-persistence"], required: true },
];

const ONLY = 'the claude command may have only the flags in docs/providers.md ("Local bridge")';

export function isClaudeCommand(command: readonly string[]): boolean {
  return /^claude(\.exe|\.cmd)?$/i.test(basename(command[0] ?? ""));
}

export function toollessProblem(command: readonly string[]): string | null {
  if (!isClaudeCommand(command)) return null;
  const args = command.slice(1);
  const seen = new Set<string>();
  const once = (key: string, shown: string): string | null => {
    if (seen.has(key)) return `the claude command has ${shown} more than once`;
    seen.add(key);
    return null;
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i] ?? "";
    const eq = arg.indexOf("=");
    const name = arg.startsWith("--") && eq > 0 ? arg.slice(0, eq) : arg;
    const inline = name === arg ? undefined : arg.slice(eq + 1);
    if (name === "--model") {
      const value = inline ?? args[++i];
      if (value === undefined || value === "" || value.startsWith("-")) {
        return "the claude command's --model needs a model name";
      }
      const twice = once("--model", "--model");
      if (twice) return twice;
      continue;
    }
    const flag = CLAUDE_FLAGS.find((f) => f.names.includes(name));
    if (!flag) return `${ONLY}, not ${arg}`;
    if (flag.empty) {
      const value = inline ?? args[++i];
      if (value !== "") return `the claude command's ${name} must be "", not ${value ?? "missing"}`;
    } else if (inline !== undefined) return `${ONLY}, not ${arg}`;
    const twice = once(flag.names.join("/"), flag.names.join("/"));
    if (twice) return twice;
  }
  const missing = CLAUDE_FLAGS.filter((f) => f.required && !seen.has(f.names.join("/")));
  if (missing.length > 0) {
    const names = missing.map((f) => (f.empty ? `${f.names[0]} ""` : f.names.join("/")));
    return `the claude command lacks ${names.join(", ")} (docs/providers.md, "Local bridge")`;
  }
  return null;
}

export interface BridgeConfig {
  command: string[];
  port: number;
  timeoutMs: number;
  passEnv: string[];
}

const VAR_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function bridgeConfig(
  env: Readonly<Record<string, string | undefined>>,
): BridgeConfig | null {
  if (!env.BD_BRIDGE_COMMAND) return null;
  const command = parseCommand(env.BD_BRIDGE_COMMAND);
  const problem = toollessProblem(command);
  if (problem) throw new Error(problem);
  const int = (name: string, fallback: number, min: number, max: number) => {
    const raw = env[name];
    if (raw === undefined) return fallback;
    const n = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
    if (!Number.isSafeInteger(n) || n < min || n > max) {
      throw new Error(`${name} must be a whole number from ${min} to ${max}, not "${raw}"`);
    }
    return n;
  };
  const port = int("BD_BRIDGE_PORT", 8789, 0, 65535);
  const timeoutMs = int("BD_BRIDGE_TIMEOUT_SECONDS", 120, 1, 86_400) * 1000;
  const passEnv = (env.BD_BRIDGE_ENV ?? "")
    .split(",")
    .map((n) => n.trim())
    .filter((n) => n !== "");
  const bad = passEnv.find((n) => !VAR_NAME.test(n));
  if (bad !== undefined) {
    throw new Error(`BD_BRIDGE_ENV must be variable names separated by commas, not "${bad}"`);
  }
  return { command, port, timeoutMs, passEnv };
}

export const AGENT_ENV: readonly string[] = [
  "PATH",
  "HOME",
  "USER",
  "LOGNAME",
  "SHELL",
  "TMPDIR",
  "LANG",
  "LC_ALL",
  "LC_CTYPE",
  "TZ",
  "XDG_CONFIG_HOME",
  "XDG_DATA_HOME",
  "XDG_CACHE_HOME",
  "XDG_RUNTIME_DIR",
  "Path",
  "PATHEXT",
  "SystemRoot",
  "SYSTEMROOT",
  "windir",
  "ComSpec",
  "COMSPEC",
  "USERPROFILE",
  "USERNAME",
  "HOMEDRIVE",
  "HOMEPATH",
  "APPDATA",
  "LOCALAPPDATA",
  "PROGRAMDATA",
  "TEMP",
  "TMP",
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "NO_PROXY",
  "http_proxy",
  "https_proxy",
  "no_proxy",
  "NODE_EXTRA_CA_CERTS",
  "SSL_CERT_FILE",
  "ANTHROPIC_API_KEY",
  "ANTHROPIC_AUTH_TOKEN",
  "ANTHROPIC_BASE_URL",
  "CLAUDE_CODE_OAUTH_TOKEN",
  "CLAUDE_CONFIG_DIR",
];

const APP_SECRETS = [
  /^BD_/,
  /^PROBE_TOKEN$/,
  /^REPORT_TOKEN$/,
  /^MODEL_DRIVER$/,
  /^CF_AI_TOKEN$/,
  /^GROQ_API_KEY$/,
  /^GEMINI_API_KEY$/,
  /^DEEPSEEK_API_KEY$/,
  /^OPENCODE_GO_API_KEY$/,
  /^CLOUDFLARE_/,
];

export function agentEnv(
  env: Readonly<Record<string, string | undefined>>,
  extra: readonly string[] = [],
): Record<string, string> {
  const refused = extra.find((n) => APP_SECRETS.some((re) => re.test(n)));
  if (refused !== undefined) {
    throw new Error(`BD_BRIDGE_ENV must not pass ${refused} to the agent: it is the app's own`);
  }
  const out: Record<string, string> = {};
  for (const name of [...AGENT_ENV, ...extra]) {
    const value = env[name];
    if (value !== undefined) out[name] = value;
  }
  return out;
}

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

const ROLES = new Set(["system", "user", "assistant"]);

export function parseChatRequest(body: unknown): Parsed<ChatRequest> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, error: "the body must be a JSON object" };
  }
  const b = body as Record<string, unknown>;
  for (const key of ["tools", "functions", "tool_choice", "function_call"]) {
    if (b[key] !== undefined) return { ok: false, error: "the bridge makes tool-less calls only" };
  }
  if (b.stream === true) return { ok: false, error: "streaming is not supported" };
  if (!Array.isArray(b.messages) || b.messages.length === 0) {
    return { ok: false, error: "messages must be a non-empty array" };
  }
  const messages: ChatMessage[] = [];
  for (const m of b.messages as unknown[]) {
    const { role, content } = (m ?? {}) as Record<string, unknown>;
    if (typeof role !== "string" || !ROLES.has(role) || typeof content !== "string") {
      return { ok: false, error: "each message needs a system, user or assistant role and text" };
    }
    messages.push({ role: role as ChatMessage["role"], content });
  }
  return { ok: true, value: { model: typeof b.model === "string" ? b.model : "", messages } };
}

export function renderPrompt(messages: readonly ChatMessage[]): string {
  const [only] = messages;
  if (messages.length === 1 && only?.role === "user") return only.content;
  const turns = messages.map((m) => `<${m.role}>\n${m.content}\n</${m.role}>`).join("\n\n");
  return `${turns}\n\nReply with the next assistant message only.`;
}

export type AgentResult =
  | { ok: true; text: string }
  | { ok: false; status: 502 | 504; error: string };

function killTree(pid: number): void {
  if (process.platform === "win32") {
    Bun.spawnSync(["taskkill", "/pid", String(pid), "/T", "/F"], {
      stdout: "ignore",
      stderr: "ignore",
    });
    return;
  }
  try {
    process.kill(-pid, "SIGKILL");
  } catch {}
}

export async function runAgent(
  command: readonly string[],
  prompt: string,
  options: { timeoutMs: number; env: Record<string, string>; signal?: AbortSignal },
): Promise<AgentResult> {
  const timeout = AbortSignal.timeout(options.timeoutMs);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  let cwd: string | null = null;
  let proc: Bun.Subprocess | null = null;
  try {
    cwd = mkdtempSync(join(tmpdir(), "bd-bridge-"));
    const child = Bun.spawn([...command], {
      cwd,
      env: options.env,
      stdin: new TextEncoder().encode(prompt),
      stdout: "pipe",
      stderr: "ignore",
      detached: true,
    });
    proc = child;
    const stopped = new Promise<"stopped">((resolve) => {
      if (signal.aborted) resolve("stopped");
      signal.addEventListener("abort", () => resolve("stopped"), { once: true });
    });
    const finished = Promise.all([new Response(child.stdout).text(), child.exited]);
    const outcome = await Promise.race([finished, stopped]);
    if (outcome === "stopped") {
      if (timeout.aborted) return { ok: false, status: 504, error: "the agent timed out" };
      return { ok: false, status: 502, error: "the request was cancelled" };
    }
    const [text, code] = outcome;
    if (code !== 0) return { ok: false, status: 502, error: `the agent exited with code ${code}` };
    const answer = text.trim();
    if (answer === "") return { ok: false, status: 502, error: "the agent printed nothing" };
    return { ok: true, text: answer };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, status: 502, error: `the agent could not start: ${message}` };
  } finally {
    if (proc !== null) {
      killTree(proc.pid);
      await Promise.race([proc.exited, Bun.sleep(2000)]);
    }
    if (cwd !== null) rmSync(cwd, { recursive: true, force: true });
  }
}

const fail = (status: number, message: string) => Response.json({ error: { message } }, { status });

export function startBridge(options: BridgeOptions): Bridge {
  const log = options.log ?? ((line: string) => console.log(line));
  const command = [...options.command];
  const env = options.env ?? agentEnv(process.env);
  const server = Bun.serve({
    hostname: BRIDGE_HOST,
    port: options.port,
    idleTimeout: 0,
    async fetch(request) {
      const host = request.headers.get("host");
      const port = server.port;
      if (host !== `${BRIDGE_HOST}:${port}` && host !== `localhost:${port}`) {
        return fail(403, "only requests to 127.0.0.1 or localhost are answered");
      }
      if (request.headers.has("origin")) return fail(403, "requests from web pages are refused");
      const path = new URL(request.url).pathname;
      if (path === "/health" && request.method === "GET") return Response.json({ ok: true });
      if (path !== "/v1/chat/completions" && path !== "/chat/completions") {
        return fail(404, "not found");
      }
      if (request.method !== "POST") return fail(405, "POST only");
      if (!request.headers.get("content-type")?.startsWith("application/json")) {
        return fail(415, "the body must be application/json");
      }
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return fail(400, "the body is not JSON");
      }
      const parsed = parseChatRequest(body);
      if (!parsed.ok) return fail(400, parsed.error);

      const started = Date.now();
      const result = await runAgent(command, renderPrompt(parsed.value.messages), {
        timeoutMs: options.timeoutMs,
        env,
        signal: request.signal,
      });
      const ms = Date.now() - started;
      if (!result.ok) {
        log(`[bridge] call failed after ${ms} ms: ${result.error}`);
        return fail(result.status, result.error);
      }
      log(`[bridge] call answered in ${ms} ms`);
      return Response.json({
        id: `bridge-${crypto.randomUUID()}`,
        object: "chat.completion",
        created: Math.floor(Date.now() / 1000),
        model: parsed.value.model,
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: result.text },
            finish_reason: "stop",
          },
        ],
      });
    },
  });
  return {
    url: `http://${BRIDGE_HOST}:${server.port}`,
    port: server.port ?? options.port,
    async stop() {
      await server.stop(true);
    },
  };
}
