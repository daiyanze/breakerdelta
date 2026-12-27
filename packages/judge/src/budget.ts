/**
 * What a run may still spend on priced providers (`modelBudgetPerMonth`).
 *
 * A provider entry with a `price` is paid per token; one without is free or
 * paid some other way and is never held back. Before a call to a priced
 * provider the chain asks `allows`; once the allowance is spent the provider
 * is skipped and the chain goes to its next one. After each answer the chain
 * reports its token counts to `spent`, so a run stops inside its own calls
 * too, not only at the next run. A call already sent when the allowance runs
 * out is not cut off, so a run can go over by the calls in flight.
 */

/** US dollars per million tokens. */
export interface TokenPrice {
  input: number;
  output: number;
}

export interface SpendGuard {
  /** Whether a provider with this price may be called now. */
  allows(price: TokenPrice | undefined): boolean;
  /** After an answer: its token counts, as the provider reported them. */
  spent(
    price: TokenPrice | undefined,
    usage: { promptTokens?: number; completionTokens?: number },
  ): void;
}

/** What these tokens cost in US dollars. */
export function tokenCost(
  price: TokenPrice,
  usage: { promptTokens?: number; completionTokens?: number },
): number {
  return (
    ((usage.promptTokens ?? 0) * price.input + (usage.completionTokens ?? 0) * price.output) / 1e6
  );
}

/** A guard with `allowance` US dollars left to spend. */
export function spendGuard(allowance: number): SpendGuard {
  let left = allowance;
  return {
    allows: (price) => price === undefined || left > 0,
    spent: (price, usage) => {
      if (price !== undefined) left -= tokenCost(price, usage);
    },
  };
}
