import { describe, expect, test } from "bun:test";
import {
  ChainExhaustedError,
  callChain,
  callsOf,
  providerGate,
  type ResolvedProvider,
  readRateLimitBody,
  readRetryAfter,
  type Validate,
} from "./index.ts";

/** A clock that only moves when the gate sleeps. */
function fakeTime() {
  let t = 1_000_000;
  const slept: number[] = [];
  return {
    now: () => t,
    sleep: async (ms: number) => {
      slept.push(ms);
      t += ms;
    },
    slept,
  };
}

const gateWith = (
  time: ReturnType<typeof fakeTime>,
  over: Partial<Parameters<typeof providerGate>[0]> = {},
) => providerGate({ spacingMs: 5000, maxWaitMs: 65_000, budgetMs: 300_000, ...time, ...over });

describe("providerGate", () => {
  test("a provider that has not said 429 is never slowed", async () => {
    const time = fakeTime();
    const gate = gateWith(time);
    for (let i = 0; i < 5; i++) expect(await gate.enter("a")).toBe(true);
    expect(time.slept).toEqual([]);
  });

  test("after a 429 it waits the time given, then spaces calls", async () => {
    const time = fakeTime();
    const gate = gateWith(time);
    expect(gate.limited("a", { retryAfterMs: 20_000 })).toBe(true);
    expect(await gate.enter("a")).toBe(true);
    expect(await gate.enter("a")).toBe(true);
    expect(time.slept).toEqual([20_000, 5000]);
    // Another provider is not held.
    expect(await gate.enter("b")).toBe(true);
    expect(time.slept).toEqual([20_000, 5000]);
  });

  test("calls made at the same time line up one spacing apart", async () => {
    const time = fakeTime();
    const sleeps: number[] = [];
    const gate = providerGate({
      spacingMs: 5000,
      maxWaitMs: 65_000,
      budgetMs: 300_000,
      now: time.now,
      sleep: async (ms) => {
        sleeps.push(ms);
      },
    });
    gate.limited("a", { retryAfterMs: 0 });
    await Promise.all([gate.enter("a"), gate.enter("a"), gate.enter("a")]);
    expect(sleeps).toEqual([5000, 10_000]);
  });

  test("a wait past maxWaitMs (a daily limit) skips the provider without waiting", async () => {
    const time = fakeTime();
    const gate = gateWith(time);
    expect(gate.limited("a", { retryAfterMs: 3_600_000 })).toBe(false);
    expect(await gate.enter("a")).toBe(false);
    expect(time.slept).toEqual([]);
  });

  test("no wait given: a minute, or an hour when the error names a daily limit", async () => {
    const time = fakeTime();
    const gate = gateWith(time);
    expect(gate.limited("a", {})).toBe(true);
    expect(gate.limited("b", { window: "minute" })).toBe(true);
    expect(gate.limited("c", { window: "day" })).toBe(false);
    expect(await gate.enter("a")).toBe(true);
    expect(time.slept).toEqual([60_000]);
  });

  test("the run waits no more than budgetMs in all", async () => {
    const time = fakeTime();
    const gate = gateWith(time, { budgetMs: 50_000 });
    gate.limited("a", { retryAfterMs: 30_000 });
    gate.limited("b", { retryAfterMs: 30_000 });
    expect(await gate.enter("a")).toBe(true);
    // b's wait is over by now: a's 30 s passed on the same clock.
    expect(await gate.enter("b")).toBe(true);
    gate.limited("b", { retryAfterMs: 30_000 });
    expect(await gate.enter("b")).toBe(false);
    expect(time.slept).toEqual([30_000]);
  });
});

describe("reading a 429", () => {
  test("retry-after in seconds or as a date", () => {
    expect(readRetryAfter("7", 0)).toBe(7000);
    expect(readRetryAfter("1.5", 0)).toBe(1500);
    expect(readRetryAfter("Thu, 01 Jan 1970 00:01:00 GMT", 0)).toBe(60_000);
    expect(readRetryAfter("soon", 0)).toBeUndefined();
    expect(readRetryAfter(null, 0)).toBeUndefined();
  });

  test("the limit's window and Gemini's retryDelay from the error body", () => {
    expect(
      readRateLimitBody(
        '{"error":{"message":"Rate limit reached on tokens per minute (TPM): Limit 8000"}}',
      ),
    ).toEqual({ window: "minute" });
    expect(readRateLimitBody('{"error":{"message":"... on requests per day (RPD): ..."}}')).toEqual(
      { window: "day" },
    );
    expect(
      readRateLimitBody(
        '[{"error":{"details":[{"quotaId":"GenerateRequestsPerDayPerProjectPerModel-FreeTier"},{"retryDelay":"37s"}]}}]',
      ),
    ).toEqual({ window: "day", retryAfterMs: 37_000 });
    expect(readRateLimitBody("nope")).toEqual({});
  });
});

const A: ResolvedProvider = { name: "a", baseUrl: "https://a.test/v1", model: "m-a" };
const B: ResolvedProvider = { name: "b", baseUrl: "https://b.test/v1", model: "m-b" };
const messages = [{ role: "user" as const, content: "go" }];
const validate: Validate<{ n: number }> = (raw) => {
  const n = (raw as { n?: unknown } | undefined)?.n;
  return typeof n === "number" ? { ok: true, value: { n } } : { ok: false, error: "n" };
};

/** Answers per host from a queue: a Response, or a completion's content. */
function script(answers: Record<string, (Response | string)[]>) {
  const hosts: string[] = [];
  const impl = async (input: string | URL | Request): Promise<Response> => {
    const host = new URL(String(input)).host;
    hosts.push(host);
    const next = answers[host]?.shift() ?? "";
    return typeof next === "string"
      ? Response.json({ choices: [{ message: { content: next } }] })
      : next;
  };
  return { fetch: impl as typeof fetch, hosts };
}

const tooMany = (headers: Record<string, string> = {}, body = "{}") =>
  new Response(body, { status: 429, headers });

describe("callChain with a gate", () => {
  test("a short 429 is waited out and the same provider asked again", async () => {
    const time = fakeTime();
    const f = script({ "a.test": [tooMany({ "retry-after": "12" }), '{"n":1}'] });
    const r = await callChain([A, B], messages, validate, {
      fetch: f.fetch,
      gate: gateWith(time),
    });
    expect(r.value).toEqual({ n: 1 });
    expect(r.provider).toBe("a");
    expect(f.hosts).toEqual(["a.test", "a.test"]);
    expect(time.slept).toEqual([12_000]);
    expect(r.calls.map((c) => [c.outcome, c.retryAfterSeconds])).toEqual([
      ["error", 12],
      ["ok", undefined],
    ]);
  });

  test("a daily limit moves on at once, and later calls skip that provider", async () => {
    const time = fakeTime();
    const gate = gateWith(time);
    const daily = tooMany({}, '{"error":{"message":"Limit reached on requests per day (RPD)"}}');
    const f = script({ "a.test": [daily], "b.test": ['{"n":1}', '{"n":2}'] });
    const first = await callChain([A, B], messages, validate, { fetch: f.fetch, gate });
    expect(first.provider).toBe("b");
    expect(first.calls[0]).toMatchObject({ outcome: "error", status: 429, limitWindow: "day" });
    const second = await callChain([A, B], messages, validate, { fetch: f.fetch, gate });
    expect(second.provider).toBe("b");
    // a was asked once only, and nothing waited.
    expect(f.hosts).toEqual(["a.test", "b.test", "b.test"]);
    expect(second.calls.map((c) => c.provider)).toEqual(["b"]);
    expect(time.slept).toEqual([]);
  });

  test("a second 429 after the wait moves on; a held provider makes no call row", async () => {
    const time = fakeTime();
    const gate = gateWith(time);
    const f = script({
      "a.test": [tooMany({ "retry-after": "5" }), tooMany({ "retry-after": "5" })],
    });
    const err = await callChain([A], messages, validate, { fetch: f.fetch, gate }).catch(
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(ChainExhaustedError);
    expect(callsOf(err).length).toBe(2);
    expect((err as ChainExhaustedError).attempts[0]?.kind).toBe("http-429");
    expect(f.hosts).toEqual(["a.test", "a.test"]);
  });

  test("without a gate a 429 moves on at once, as before", async () => {
    const f = script({ "a.test": [tooMany({ "retry-after": "5" })], "b.test": ['{"n":3}'] });
    const r = await callChain([A, B], messages, validate, { fetch: f.fetch });
    expect(r.provider).toBe("b");
    expect(f.hosts).toEqual(["a.test", "b.test"]);
  });
});
