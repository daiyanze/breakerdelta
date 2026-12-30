import { WORKERS_AI_BINDING_URL } from "@bd/contracts";

export interface WorkersAi {
  run(model: string, inputs: WorkersAiInputs): Promise<unknown>;
}

export interface WorkersAiInputs {
  messages: { role: string; content: string }[];
  temperature?: number;
  chat_template_kwargs?: { enable_thinking: false; thinking: false };
}

function asksNoThinking(kwargs: unknown): boolean {
  return (
    typeof kwargs === "object" &&
    kwargs !== null &&
    (kwargs as Record<string, unknown>).enable_thinking === false
  );
}

export function isWorkersAiBinding(url: string): boolean {
  return url === WORKERS_AI_BINDING_URL || url.startsWith(`${WORKERS_AI_BINDING_URL}/`);
}

export function usesWorkersAiScheme(url: string): boolean {
  return url.toLowerCase().startsWith("workers-ai:");
}

export function completionText(answer: unknown): string | null {
  if (typeof answer !== "object" || answer === null) return null;
  const a = answer as Record<string, unknown>;
  const choice = Array.isArray(a.choices) ? (a.choices[0] as Record<string, unknown>) : null;
  const message = choice?.message as Record<string, unknown> | undefined;
  if (typeof message?.content === "string" && message.content !== "") return message.content;
  if (typeof a.response === "string" && a.response !== "") return a.response;
  if (typeof a.response === "object" && a.response !== null) return JSON.stringify(a.response);
  if (typeof a.output_text === "string" && a.output_text !== "") return a.output_text;
  if (Array.isArray(a.output)) {
    for (const item of a.output as Record<string, unknown>[]) {
      if (item?.type !== "message" || !Array.isArray(item.content)) continue;
      for (const part of item.content as Record<string, unknown>[]) {
        if (part?.type === "output_text" && typeof part.text === "string" && part.text !== "")
          return part.text;
      }
    }
  }
  return null;
}

function statusOf(err: unknown): number {
  const text = err instanceof Error ? err.message : String(err);
  return /\b(429|4006|3040)\b|rate.?limit|allocation|capacity/i.test(text) ? 429 : 502;
}

export function withWorkersAi(inner: typeof fetch, binding: WorkersAi): typeof fetch {
  const wrapped = async (input: Request | string | URL, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    if (!isWorkersAiBinding(url)) return inner(input, init);
    let body: {
      model?: unknown;
      messages?: unknown;
      temperature?: unknown;
      chat_template_kwargs?: unknown;
    };
    try {
      body = JSON.parse(String(init?.body ?? ""));
    } catch {
      return new Response(null, { status: 400 });
    }
    if (typeof body.model !== "string" || !Array.isArray(body.messages))
      return new Response(null, { status: 400 });
    const inputs: WorkersAiInputs = {
      messages: (body.messages as { role?: unknown; content?: unknown }[]).map((m) => ({
        role: String(m?.role ?? "user"),
        content: String(m?.content ?? ""),
      })),
      ...(typeof body.temperature === "number" ? { temperature: body.temperature } : {}),
      ...(asksNoThinking(body.chat_template_kwargs)
        ? { chat_template_kwargs: { enable_thinking: false, thinking: false } }
        : {}),
    };
    const signal = init?.signal ?? null;
    let answer: unknown;
    try {
      answer = await abortable(binding.run(body.model, inputs), signal);
    } catch (err) {
      if (signal?.aborted) throw err;
      return new Response(null, { status: statusOf(err) });
    }
    const content = completionText(answer);
    const usage = (answer as { usage?: unknown } | null)?.usage;
    return Response.json({
      choices: [{ message: { role: "assistant", content: content ?? "" } }],
      ...(usage !== undefined ? { usage } : {}),
    });
  };
  return wrapped as typeof fetch;
}

function abortable<T>(work: Promise<T>, signal: AbortSignal | null): Promise<T> {
  if (!signal) return work;
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
    work.then(
      (v) => {
        signal.removeEventListener("abort", onAbort);
        resolve(v);
      },
      (e) => {
        signal.removeEventListener("abort", onAbort);
        reject(e);
      },
    );
  });
}
