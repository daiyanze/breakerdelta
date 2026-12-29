export type BelongDecision = "keep" | "remove" | "hold";

export function belongDecision(total: number, off: number): BelongDecision {
  if (off <= 0) return "keep";
  return off * 2 > total ? "hold" : "remove";
}

export function offIds(offered: readonly string[], named: readonly string[]): string[] | null {
  const ids = new Set(offered);
  return named.every((id) => ids.has(id)) ? [...new Set(named)] : null;
}
