import { describe, expect, test } from "bun:test";
import { atMost, perHost } from "./host-limit.ts";

/** Runs every URL, recording the most requests open at once per host. */
async function peaks(limit: number, urls: readonly string[]): Promise<Map<string, number>> {
  const open = new Map<string, number>();
  const peak = new Map<string, number>();
  const fetchOne = perHost(limit, async (url) => {
    const host = new URL(url).hostname;
    const now = (open.get(host) ?? 0) + 1;
    open.set(host, now);
    peak.set(host, Math.max(peak.get(host) ?? 0, now));
    await new Promise((r) => setTimeout(r, 2));
    open.set(host, (open.get(host) ?? 1) - 1);
    return url;
  });
  const answers = await Promise.all(urls.map(fetchOne));
  expect(answers).toEqual([...urls]);
  return peak;
}

describe("perHost", () => {
  const many = (host: string, n: number) =>
    Array.from({ length: n }, (_, i) => `https://${host}/p/${i}/feed`);

  test("holds one host to the limit and answers every URL in order", async () => {
    const peak = await peaks(2, many("blogs.test", 10));
    expect(peak.get("blogs.test")).toBe(2);
  });

  test("does not hold back other hosts", async () => {
    const peak = await peaks(1, [...many("a.test", 4), ...many("b.test", 4)]);
    expect(peak.get("a.test")).toBe(1);
    expect(peak.get("b.test")).toBe(1);
  });

  test("a limit below 1 still lets one through; a failure frees its place", async () => {
    let calls = 0;
    const fetchOne = perHost(0, async (url) => {
      calls++;
      if (url.endsWith("/0")) throw new Error("down");
      return url;
    });
    const results = await Promise.allSettled([0, 1, 2].map((i) => fetchOne(`https://x.test/${i}`)));
    expect(results.map((r) => r.status)).toEqual(["rejected", "fulfilled", "fulfilled"]);
    expect(calls).toBe(3);
  });

  test("giveUp: a host that is down is asked once; its other URLs get skipped at once", async () => {
    const asked: string[] = [];
    const fetchOne = perHost(
      1,
      async (url: string): Promise<string> => {
        asked.push(url);
        return url.includes("down.test") ? "unreachable" : "ok";
      },
      { when: (a) => a === "unreachable", skipped: (url, cause) => `skipped ${url} (${cause})` },
    );
    const answers = await Promise.all(
      [...many("down.test", 3), ...many("up.test", 2)].map(fetchOne),
    );
    expect(answers).toEqual([
      "unreachable",
      "skipped https://down.test/p/1/feed (unreachable)",
      "skipped https://down.test/p/2/feed (unreachable)",
      "ok",
      "ok",
    ]);
    expect(asked).toEqual([
      "https://down.test/p/0/feed",
      "https://up.test/p/0/feed",
      "https://up.test/p/1/feed",
    ]);
  });

  test("giveUp: an answer it does not name stops nothing", async () => {
    let calls = 0;
    const fetchOne = perHost(
      2,
      async (): Promise<string> => {
        calls++;
        return "404";
      },
      { when: (a) => a === "unreachable", skipped: () => "skipped" },
    );
    expect(await Promise.all(many("one.test", 4).map(fetchOne))).toEqual([
      "404",
      "404",
      "404",
      "404",
    ]);
    expect(calls).toBe(4);
  });
});

describe("atMost: a limit over every host", () => {
  test("never runs more than the limit at once, and runs every task", async () => {
    let open = 0;
    let peak = 0;
    const atOnce = atMost(3);
    const done = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        atOnce(async () => {
          open++;
          peak = Math.max(peak, open);
          await new Promise((r) => setTimeout(r, 2));
          open--;
          return i;
        }),
      ),
    );
    expect(done).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(peak).toBe(3);
  });

  test("a task that throws frees its place", async () => {
    const atOnce = atMost(1);
    const first = atOnce(async () => {
      throw new Error("boom");
    });
    const second = atOnce(async () => "ran");
    await expect(first).rejects.toThrow("boom");
    expect(await second).toBe("ran");
  });

  test("a task waiting aside gives up its place until the wait ends", async () => {
    const atOnce = atMost(1);
    const order: string[] = [];
    let wake: () => void = () => {};
    const sleeping = new Promise<void>((r) => {
      wake = r;
    });
    const first = atOnce(async () => {
      order.push("first starts");
      await atOnce.aside(sleeping);
      order.push("first resumes");
    });
    const second = atOnce(async () => {
      order.push("second runs");
      wake();
    });
    await Promise.all([first, second]);
    expect(order).toEqual(["first starts", "second runs", "first resumes"]);
  });
});
