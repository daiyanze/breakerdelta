import { describe, expect, test } from "bun:test";
import { fetchSource, USER_AGENT, userAgent } from "./http.ts";

/** A fetch that answers from a list, one response (or error) per call, and records each call. */
function scripted(answers: (Response | Error)[]) {
  const calls: { url: string; init: RequestInit | undefined }[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init });
    const next = answers.shift();
    if (!next) throw new Error("no more answers");
    if (next instanceof Error) throw next;
    return next;
  }) as unknown as typeof fetch;
  return { f, calls };
}

const waits: number[] = [];
const sleep = async (ms: number) => {
  waits.push(ms);
};
const opts = (f: typeof fetch) => ({
  fetch: f,
  sleep,
  timeoutMs: 1000,
  retries: 2,
  retryDelayMs: 100,
});

describe("the user agent names this instance, never the official site for a copy", () => {
  test("its site when canonicalOrigin is set, else the project's repository", () => {
    expect(userAgent("https://news.example.org")).toBe(
      "BreakerDelta/0.1 (+https://news.example.org)",
    );
    expect(userAgent("")).toBe("BreakerDelta/0.1 (+https://github.com/daiyanze/breakerdelta)");
    expect(USER_AGENT).toBe(userAgent(""));
  });

  test("the one given is the one sent", async () => {
    const { f, calls } = scripted([new Response("ok")]);
    await fetchSource("https://x.test/", { ...opts(f), userAgent: userAgent("https://a.test") });
    const headers = calls[0]?.init?.headers as Record<string, string>;
    expect(headers["user-agent"]).toBe("BreakerDelta/0.1 (+https://a.test)");
  });
});

describe("fetchSource", () => {
  test("returns the body, status and content type, with the user agent and a timeout", async () => {
    const { f, calls } = scripted([
      new Response("[]", { status: 200, headers: { "content-type": "application/json" } }),
    ]);
    const r = await fetchSource("https://x.test/a", opts(f));
    expect(r).toEqual({
      ok: true,
      url: "https://x.test/a",
      status: 200,
      contentType: "application/json",
      body: "[]",
      attempts: 1,
    });
    const headers = calls[0]?.init?.headers as Record<string, string>;
    expect(headers["user-agent"]).toBe(USER_AGENT);
    expect(calls[0]?.init?.signal).toBeInstanceOf(AbortSignal);
  });

  test("retries 5xx, 429 and network errors with doubling waits", async () => {
    waits.length = 0;
    const { f } = scripted([
      new Response("", { status: 503 }),
      new Error("connection reset"),
      new Response("ok", { status: 200 }),
    ]);
    const r = await fetchSource("https://x.test/", opts(f));
    expect(r).toMatchObject({ ok: true, body: "ok", attempts: 3 });
    expect(waits).toEqual([100, 200]);

    const limited = scripted([new Response("", { status: 429 }), new Response("ok")]);
    expect(await fetchSource("https://x.test/", opts(limited.f))).toMatchObject({
      ok: true,
      attempts: 2,
    });
  });

  test("gives up after the last retry and reports the last failure", async () => {
    const { f, calls } = scripted([
      new Response("", { status: 500 }),
      new Response("", { status: 502 }),
      new Response("", { status: 503 }),
    ]);
    const r = await fetchSource("https://x.test/", opts(f));
    expect(r).toEqual({
      ok: false,
      url: "https://x.test/",
      status: 503,
      error: "HTTP 503",
      attempts: 3,
    });
    expect(calls).toHaveLength(3);
  });

  test("does not retry a 4xx other than 429", async () => {
    const { f, calls } = scripted([new Response("", { status: 404 })]);
    const r = await fetchSource("https://x.test/", opts(f));
    expect(r).toMatchObject({ ok: false, status: 404, error: "HTTP 404", attempts: 1 });
    expect(calls).toHaveLength(1);
  });

  test("a timeout is a failed attempt, not a throw", async () => {
    const { f } = scripted([
      new DOMException("The operation timed out.", "TimeoutError"),
      new DOMException("The operation timed out.", "TimeoutError"),
      new DOMException("The operation timed out.", "TimeoutError"),
    ]);
    const r = await fetchSource("https://x.test/", opts(f));
    expect(r).toMatchObject({ ok: false, status: null, attempts: 3 });
    if (!r.ok) expect(r.error).toContain("timed out");
  });

  test("the timeout really aborts a hanging fetch", async () => {
    const hang = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
      })) as unknown as typeof fetch;
    const r = await fetchSource("https://x.test/", {
      fetch: hang,
      timeoutMs: 20,
      retries: 0,
      retryDelayMs: 0,
    });
    expect(r).toMatchObject({ ok: false, status: null, attempts: 1 });
  });

  test("retries 0 means one attempt", async () => {
    const { f, calls } = scripted([new Response("", { status: 500 })]);
    const r = await fetchSource("https://x.test/", { ...opts(f), retries: 0 });
    expect(r).toMatchObject({ ok: false, attempts: 1 });
    expect(calls).toHaveLength(1);
  });
});

describe("maxBytes: one huge body cannot take the run's memory", () => {
  const big = (bytes: number, headers?: Record<string, string>) =>
    new Response(
      new ReadableStream({
        start(c) {
          // In chunks, as a network body arrives.
          for (let sent = 0; sent < bytes; sent += 1000) {
            c.enqueue(new TextEncoder().encode("x".repeat(Math.min(1000, bytes - sent))));
          }
          c.close();
        },
      }),
      { status: 200, ...(headers ? { headers } : {}) },
    );

  test("a body within the limit is read whole", async () => {
    const { f } = scripted([big(3000)]);
    const r = await fetchSource("https://a.test/feed", { ...opts(f), maxBytes: 3000 });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.body).toHaveLength(3000);
  });

  test("a longer body fails at once, without a retry", async () => {
    const { f, calls } = scripted([big(5000), big(10)]);
    const r = await fetchSource("https://a.test/feed", { ...opts(f), maxBytes: 3000 });
    expect(r).toMatchObject({ ok: false, status: 200, error: "body over 3000 bytes", attempts: 1 });
    expect(calls).toHaveLength(1);
  });

  test("a declared length over the limit fails before the body is read", async () => {
    const { f } = scripted([big(10, { "content-length": "999999" })]);
    const r = await fetchSource("https://a.test/feed", { ...opts(f), maxBytes: 3000 });
    expect(r).toMatchObject({ ok: false, error: "body over 3000 bytes" });
  });

  test("multi-byte characters split across chunks decode whole", async () => {
    const bytes = new TextEncoder().encode("新品新品");
    const res = new Response(
      new ReadableStream({
        start(c) {
          c.enqueue(bytes.slice(0, 4));
          c.enqueue(bytes.slice(4));
          c.close();
        },
      }),
    );
    const { f } = scripted([res]);
    const r = await fetchSource("https://a.test/feed", { ...opts(f), maxBytes: 100 });
    expect(r.ok && r.body).toBe("新品新品");
  });
});
