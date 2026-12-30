export interface TokenPrice {
  input: number;
  output: number;
}

export interface SpendGuard {
  allows(price: TokenPrice | undefined): boolean;
  spent(
    price: TokenPrice | undefined,
    usage: { promptTokens?: number; completionTokens?: number },
  ): void;
}

export function tokenCost(
  price: TokenPrice,
  usage: { promptTokens?: number; completionTokens?: number },
): number {
  return (
    ((usage.promptTokens ?? 0) * price.input + (usage.completionTokens ?? 0) * price.output) / 1e6
  );
}

export function spendGuard(allowance: number): SpendGuard {
  let left = allowance;
  return {
    allows: (price) => price === undefined || left > 0,
    spent: (price, usage) => {
      if (price !== undefined) left -= tokenCost(price, usage);
    },
  };
}
