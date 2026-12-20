/** `bun run images`: the caller of the pipeline's `/__images` (ADR 0031). */
import { describe, expect, test } from "bun:test";
import type { ImageBackfillOutput } from "../apps/pipeline/src/core/image-backfill.ts";
import { type Io, main } from "./backfill-images.ts";

const step = (over: Partial<ImageBackfillOutput>): ImageBackfillOutput => ({
  slot: "20261119T0500",
  waves: 5,
  from: 0,
  next: null,
  had: 0,
  hidden: 0,
  tried: 0,
  filled: 0,
  pages: 0,
  failed: 0,
  images: { kept: 0, refused: 0, failedCheck: 0 },
  ...over,
});

/** A pipeline that answers with `answers` in turn. */
function io(answers: (ImageBackfillOutput | number)[], env: Io["env"] = { PROBE_TOKEN: "secret" }) {
  const lines: string[] = [];
  const calls: { url: string; method: string; auth: string | null }[] = [];
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      auth: new Headers(init?.headers).get("authorization"),
    });
    const answer = answers.shift();
    if (answer === undefined) throw new TypeError("connection refused");
    return typeof answer === "number"
      ? new Response("", { status: answer })
      : Response.json(answer);
  }) as typeof fetch;
  return { io: { out: (l: string) => lines.push(l), env, fetch: f }, lines, calls };
}

describe("bun run images", () => {
  test("calls until the board's end, with the token, and prints counts", async () => {
    const t = io([
      step({ next: 3, had: 1, tried: 2, filled: 2, pages: 2 }),
      step({ from: 3, tried: 2, filled: 1, pages: 3, failed: 1 }),
    ]);
    expect(await main(["--url", "https://pipeline.example", "--limit", "2"], t.io)).toBe(0);
    expect(t.calls).toEqual([
      {
        url: "https://pipeline.example/__images?from=0&limit=2",
        method: "POST",
        auth: "Bearer secret",
      },
      {
        url: "https://pipeline.example/__images?from=3&limit=2",
        method: "POST",
        auth: "Bearer secret",
      },
    ]);
    expect(t.lines).toEqual([
      "20261119T0500 waves 1-3 of 5: 2 filled, 2 pages read (0 failed)",
      "20261119T0500 waves 4-5 of 5: 1 filled, 3 pages read (1 failed)",
      "done: 3 waves got an image, 1 already had one, 1 have none to offer, 0 hidden by the desk; 5 pages read, 1 failed, 0 refuse previews",
    ]);
  });

  test("local mode by default, BD_PIPELINE_URL when set, --from as the start", async () => {
    const local = io([step({})]);
    await main([], local.io);
    expect(local.calls[0]?.url).toBe("http://127.0.0.1:8787/__images?from=0");
    const named = io([step({ from: 4 })], {
      PROBE_TOKEN: "secret",
      BD_PIPELINE_URL: "https://pipeline.example",
    });
    await main(["--from", "4"], named.io);
    expect(named.calls[0]?.url).toBe("https://pipeline.example/__images?from=4");
  });

  test("no token, or a wrong number: exit 2 and no call", async () => {
    const none = io([], {});
    expect(await main([], none.io)).toBe(2);
    const bad = io([]);
    expect(await main(["--limit", "many"], bad.io)).toBe(2);
    expect(await main(["--limit", "0"], bad.io)).toBe(2);
    expect([...none.calls, ...bad.calls]).toEqual([]);
  });

  test("newsImages off and no run yet end at once, exit 0", async () => {
    const off = io([step({ off: true, slot: null })]);
    expect(await main([], off.io)).toBe(0);
    expect(off.lines[0]).toContain("newsImages is off");
    const empty = io([step({ slot: null, waves: 0 })]);
    expect(await main([], empty.io)).toBe(0);
    expect(empty.lines[0]).toContain("no run yet");
  });

  test("a 404, another status or no answer: exit 1, the token is never printed", async () => {
    const missing = io([404]);
    expect(await main([], missing.io)).toBe(1);
    expect(missing.lines[0]).toContain("404");
    const broken = io([500]);
    expect(await main([], broken.io)).toBe(1);
    const down = io([]);
    expect(await main([], down.io)).toBe(1);
    expect([...missing.lines, ...broken.lines, ...down.lines].join("\n")).not.toContain("secret");
  });

  test("a pipeline that reads nothing and asks again does not loop", async () => {
    const t = io([step({ next: 0 }), step({ next: 0 })]);
    expect(await main([], t.io)).toBe(1);
    expect(t.calls.length).toBe(1);
  });
});
