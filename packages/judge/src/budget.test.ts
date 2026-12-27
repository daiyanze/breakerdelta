/** The model budget: which providers a chain may still call, and when it stops. */
import { describe, expect, test } from "bun:test";
import { spendGuard, tokenCost } from "./budget.ts";
import { ChainExhaustedError, callChain, type ResolvedProvider } from "./index.ts";

const PRICE = { input: 1, output: 2 };
const PAID: ResolvedProvider = {
  name: "paid",
  baseUrl: "https://paid.test/v1",
  model: "m",
  price: PRICE,
};
const FREE: ResolvedProvider = { name: "free", baseUrl: "https://free.test/v1", model: "m" };
const any = (raw: unknown) => ({ ok: true as const, value: raw });

/** Every host answers and reports a million tokens in and none out. */
function endpoint() {
  const hosts: string[] = [];
  const impl = async (input: string | URL | Request) => {
    hosts.push(new URL(String(input)).host);
    return Response.json({
      choices: [{ message: { content: "{}" } }],
      usage: { prompt_tokens: 1_000_000, completion_tokens: 0 },
    });
  };
  return { fetch: impl as typeof fetch, hosts };
}
const ask = (providers: ResolvedProvider[], options: Parameters<typeof callChain>[3]) =>
  callChain(providers, [{ role: "user", content: "x" }], any, options);

describe("the model budget", () => {
  test("a cost is tokens at the price per million", () => {
    expect(tokenCost(PRICE, { promptTokens: 500_000, completionTokens: 250_000 })).toBe(1);
    expect(tokenCost(PRICE, {})).toBe(0);
  });

  test("calls inside a run use the allowance up, then the chain goes to the free provider", async () => {
    const { fetch, hosts } = endpoint();
    const spend = spendGuard(1.5);
    for (let i = 0; i < 3; i++) await ask([PAID, FREE], { fetch, spend });
    expect(hosts).toEqual(["paid.test", "paid.test", "free.test"]);
  });

  test("with nothing left a priced provider is not called, and says why", async () => {
    const { fetch, hosts } = endpoint();
    const err = await ask([PAID], { fetch, spend: spendGuard(0) }).catch((e: unknown) => e);
    if (!(err instanceof ChainExhaustedError)) throw new Error("the chain did not fail");
    expect(err.attempts.map((a) => a.kind)).toEqual(["budget"]);
    expect(err.calls).toEqual([]);
    expect(hosts).toEqual([]);
  });

  test("without a guard a priced provider is called", async () => {
    const { fetch, hosts } = endpoint();
    await ask([PAID], { fetch });
    expect(hosts).toEqual(["paid.test"]);
  });
});
