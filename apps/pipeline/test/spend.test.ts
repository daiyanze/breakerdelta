/** `modelBudgetPerMonth`: what a run may still spend on priced providers. */
import { describe, expect, test } from "bun:test";
import { type Provider, SettingsSchema } from "@bd/contracts";
import { drizzleOver, modelCalls } from "@bd/db";
import { releasedBudget, runAllowance } from "../src/core/spend.ts";
import { migratedDatabase } from "./helpers.ts";

const PAID: Provider = {
  name: "paid",
  baseUrl: "https://paid.test/v1",
  model: "m",
  price: { input: 1, output: 2 },
};
const FREE: Provider = { name: "free", baseUrl: "https://free.test/v1", model: "m" };
const NOW = Date.UTC(2026, 11, 10, 12);

const settings = (over: Record<string, unknown> = {}) =>
  SettingsSchema.parse({
    assignProviders: [PAID],
    summarizeProviders: [FREE, PAID],
    modelBudgetPerMonth: 31,
    ...over,
  });

function setup() {
  const db = drizzleOver(migratedDatabase().db);
  const call = (at: number, over: Partial<typeof modelCalls.$inferInsert> = {}) =>
    db.insert(modelCalls).values({
      slot: "20261210T1200",
      task: "assign",
      provider: "paid",
      model: "m",
      outcome: "ok",
      promptTokens: 1_000_000,
      completionTokens: 500_000,
      at,
      ...over,
    });
  return { db, call };
}

describe("the run's allowance", () => {
  test("the budget is released day by day, whole on the month's last day", () => {
    expect(releasedBudget(31, Date.UTC(2026, 11, 1))).toBe(1);
    expect(releasedBudget(31, NOW)).toBe(10);
    expect(releasedBudget(31, Date.UTC(2026, 11, 31, 23, 59))).toBe(31);
    expect(releasedBudget(28, Date.UTC(2027, 1, 28))).toBe(28);
  });

  test("this month's priced calls are taken off; last month's and free ones are not", async () => {
    const { db, call } = setup();
    expect(await runAllowance(db, settings(), NOW)).toBe(10);
    await call(NOW - 1); // $2
    await call(Date.UTC(2026, 10, 30), { slot: "20261130T2300" });
    await call(Date.UTC(2026, 11, 1), { slot: "20261201T0000", promptTokens: 0 }); // $1
    await call(NOW - 1, { provider: "free" });
    await call(NOW - 1, { model: "another" });
    expect(await runAllowance(db, settings(), NOW)).toBe(7);
  });

  test("a timed-out call counts as an average answered one; another error as nothing", async () => {
    const { db, call } = setup();
    const none = { outcome: "error" as const, promptTokens: null, completionTokens: null };
    await call(NOW - 1);
    await call(NOW - 1, { ...none, failure: "timeout" });
    await call(NOW - 1, { ...none, failure: "http-429" });
    expect(await runAllowance(db, settings(), NOW)).toBe(6);
  });

  test("never below zero, and no limit with 0 or with no priced provider", async () => {
    const { db, call } = setup();
    for (let i = 0; i < 6; i++) await call(NOW - 1);
    expect(await runAllowance(db, settings(), NOW)).toBe(0);
    expect(await runAllowance(db, settings({ modelBudgetPerMonth: 0 }), NOW)).toBeNull();
    const free = settings({ assignProviders: [FREE], summarizeProviders: [FREE] });
    expect(await runAllowance(db, free, NOW)).toBeNull();
  });
});
