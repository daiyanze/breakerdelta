/**
 * What a run may still spend on priced model providers
 * (`modelBudgetPerMonth`, a provider's `price`).
 *
 * The month's spend is worked out from the `model_calls` rows of the
 * calendar month's slots (UTC): each row's tokens at the price its
 * provider and model have in the settings now. The budget is released day by
 * day, so a busy first week cannot use the whole month. The month's spend is
 * this program's estimate, not the provider's bill:
 *
 * - a call that timed out reports no tokens but may be billed, so it counts
 *   as an average answered call of the same provider and model;
 * - a provider's free allowance and cached-input price are not taken off,
 *   so the estimate is on the high side;
 * - a price changed during the month re-prices the whole month.
 */
import type { Provider, Settings } from "@bd/contracts";
import { type Db, modelCalls } from "@bd/db";
import { type TokenPrice, tokenCost } from "@bd/judge";
import { gte, sql } from "drizzle-orm";

const DAY_MS = 86_400_000;

/** The part of a month's budget released by `now`: n/d on the n-th of d days (UTC). */
export function releasedBudget(perMonth: number, now: number): number {
  const date = new Date(now);
  const start = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
  const end = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
  return (perMonth * date.getUTCDate()) / Math.round((end - start) / DAY_MS);
}

/** Each priced provider and model of the chains, by `name` and `model`; the dearer when listed twice. */
function prices(providers: readonly Provider[]): Map<string, TokenPrice> {
  const out = new Map<string, TokenPrice>();
  for (const { name, model, price } of providers) {
    if (!price) continue;
    const key = JSON.stringify([name, model]);
    const other = out.get(key);
    out.set(key, {
      input: Math.max(price.input, other?.input ?? 0),
      output: Math.max(price.output, other?.output ?? 0),
    });
  }
  return out;
}

/** US dollars left for a run that starts at `now`; null when nothing limits it. */
export async function runAllowance(
  db: Db,
  settings: Pick<Settings, "assignProviders" | "summarizeProviders" | "modelBudgetPerMonth">,
  now: number,
): Promise<number | null> {
  if (settings.modelBudgetPerMonth === 0) return null;
  const priced = prices([...settings.assignProviders, ...settings.summarizeProviders]);
  if (priced.size === 0) return null;
  // By slot (`YYYYMMDDTHHmm`, UTC), which is indexed, not by `at`.
  const monthStart = `${new Date(now).toISOString().slice(0, 7).replace("-", "")}01`;
  const rows = await db
    .select({
      provider: modelCalls.provider,
      model: modelCalls.model,
      promptTokens: sql<number>`coalesce(sum(${modelCalls.promptTokens}), 0)`,
      completionTokens: sql<number>`coalesce(sum(${modelCalls.completionTokens}), 0)`,
      answered: sql<number>`count(${modelCalls.promptTokens})`,
      timedOut: sql<number>`sum(case when ${modelCalls.failure} = 'timeout' then 1 else 0 end)`,
    })
    .from(modelCalls)
    .where(gte(modelCalls.slot, monthStart))
    .groupBy(modelCalls.provider, modelCalls.model);
  let spent = 0;
  for (const row of rows) {
    const price = priced.get(JSON.stringify([row.provider, row.model]));
    if (!price) continue;
    const cost = tokenCost(price, {
      promptTokens: Number(row.promptTokens),
      completionTokens: Number(row.completionTokens),
    });
    const answered = Number(row.answered);
    spent += answered === 0 ? cost : cost * (1 + Number(row.timedOut) / answered);
  }
  return Math.max(0, releasedBudget(settings.modelBudgetPerMonth, now) - spent);
}
