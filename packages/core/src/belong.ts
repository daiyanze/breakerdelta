/**
 * What code does with the echoes the model says are not part of a topic's
 * story (ADR 0047). The model only names ids; this decides (invariant 1).
 *
 * - `keep`: none is named.
 * - `remove`: those echoes leave the topic.
 * - `hold`: more than half of the topic's echoes are named. Then it is not
 *   clear which part is the story, so none is taken out.
 */
export type BelongDecision = "keep" | "remove" | "hold";

/** `total`: the topic's echoes now; `off`: those of them found not to belong. */
export function belongDecision(total: number, off: number): BelongDecision {
  if (off <= 0) return "keep";
  return off * 2 > total ? "hold" : "remove";
}

/**
 * The ids of a model answer that code accepts, without repeats; null when it
 * names an echo that was not offered (invariant 2), so the whole answer is
 * dropped.
 */
export function offIds(offered: readonly string[], named: readonly string[]): string[] | null {
  const ids = new Set(offered);
  return named.every((id) => ids.has(id)) ? [...new Set(named)] : null;
}
