import { describe, expect, mock, test } from "bun:test";

mock.module("cloudflare:workers", () => ({
  WorkerEntrypoint: class {
    constructor(
      readonly ctx: unknown,
      readonly env: unknown,
    ) {}
  },
}));
const WORKER = "./worker.ts";
const { SubscriptionsEntrypoint } = (await import(WORKER)) as {
  SubscriptionsEntrypoint: new (
    ctx: unknown,
    env: unknown,
  ) => {
    subscribe(r: unknown): Promise<unknown>;
    confirm(t: string): Promise<unknown>;
  };
};

const PORT = [
  "confirm",
  "confirmAgain",
  "daily",
  "follow",
  "save",
  "subscribe",
  "undo",
  "unsubscribe",
  "view",
  "weekly",
];

describe("SubscriptionsEntrypoint (#82)", () => {
  test("offers bd-web the port's methods and nothing else over RPC", () => {
    const own = Object.getOwnPropertyNames(SubscriptionsEntrypoint.prototype)
      .filter((n) => n !== "constructor")
      .sort();
    expect(own).toEqual(PORT);
  });

  test("with no private database or no secret the list is closed", async () => {
    const ctx = { waitUntil: () => {} };
    for (const env of [{ SUBSCRIBE_SECRET: "s" }, { PRIVATE_DB: {} }]) {
      const e = new SubscriptionsEntrypoint(ctx, env);
      expect(
        await e.subscribe({ email: "a@example.org", lang: "en", client: "c", trap: "", since: 0 }),
      ).toEqual({ kind: "refused" });
      expect(await e.confirm("token")).toEqual({ kind: "invalid" });
    }
  });
});
