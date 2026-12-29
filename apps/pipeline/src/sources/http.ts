export function userAgent(canonicalOrigin: string): string {
  return `BreakerDelta/0.1 (+${canonicalOrigin === "" ? PROJECT : canonicalOrigin})`;
}

const PROJECT = "https://github.com/daiyanze/breakerdelta";

export const USER_AGENT = userAgent("");

export interface FetchOptions {
  timeoutMs: number;
  retries: number;
  retryDelayMs: number;
  maxBytes?: number;
  hold?: () => Promise<() => void>;
  userAgent?: string;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

export type FetchResult =
  | {
      ok: true;
      url: string;
      status: number;
      contentType: string | null;
      body: string;
      attempts: number;
      release?: () => void;
    }
  | { ok: false; url: string; status: number | null; error: string; attempts: number };

const sleepFor = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function retryable(status: number): boolean {
  return status === 429 || status >= 500;
}

export async function fetchSource(url: string, opts: FetchOptions): Promise<FetchResult> {
  const doFetch = opts.fetch ?? fetch;
  const sleep = opts.sleep ?? sleepFor;
  let attempts = 0;
  let last: { status: number | null; error: string } = { status: null, error: "not fetched" };
  while (attempts <= opts.retries) {
    if (attempts > 0) await sleep(opts.retryDelayMs * 2 ** (attempts - 1));
    attempts++;
    try {
      const res = await doFetch(url, {
        headers: { "user-agent": opts.userAgent ?? USER_AGENT, accept: "*/*" },
        signal: AbortSignal.timeout(opts.timeoutMs),
        redirect: "follow",
      });
      const release = opts.hold ? await opts.hold() : undefined;
      let body: string | null;
      try {
        body = await readBody(res, opts.maxBytes);
      } catch (err) {
        release?.();
        throw err;
      }
      if (body === null) {
        release?.();
        last = { status: res.status, error: `body over ${opts.maxBytes} bytes` };
        break;
      }
      if (res.ok) {
        const contentType = res.headers.get("content-type");
        return {
          ok: true,
          url,
          status: res.status,
          contentType,
          body,
          attempts,
          ...(release ? { release } : {}),
        };
      }
      release?.();
      last = { status: res.status, error: `HTTP ${res.status}` };
      if (!retryable(res.status)) break;
    } catch (err) {
      last = { status: null, error: err instanceof Error ? err.message : String(err) };
    }
  }
  return { ok: false, url, ...last, attempts };
}

async function readBody(res: Response, maxBytes: number | undefined): Promise<string | null> {
  if (maxBytes === undefined) return await res.text();
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    await res.body?.cancel().catch(() => {});
    return null;
  }
  if (res.body === null) return "";
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
  return text + decoder.decode();
}
