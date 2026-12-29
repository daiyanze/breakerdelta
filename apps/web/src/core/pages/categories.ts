/**
 * The edition's waves grouped by the category each topic was given when it
 * was made (#655, `RankRow.category`), for the section pages and the briefs.
 * Nothing is decided here: a category's waves keep the ranking's order,
 * and the categories are in the order of their tallest wave. A wave with
 * no category is in no group.
 */
import type { RankRow } from "@bd/contracts";
import type { StringKey, Translate } from "../strings/index.ts";

/** The names of the categories the settings offer by default (`topicCategories`). */
export const NAMES: Readonly<Record<string, StringKey>> = {
  models: "category.models",
  agents: "category.agents",
  "developer-tools": "category.developer-tools",
  "open-source": "category.open-source",
  research: "category.research",
  "infrastructure-chips": "category.infrastructure-chips",
  security: "category.security",
  "policy-business": "category.policy-business",
};

/** A category's page (`section.tsx`): its waves in the latest edition, set as a newspaper page. */
export const sectionPath = (key: string) => `/section/${key}`;

/** A category's name: the page's string for a default key, else the owner's key as words. */
export function categoryName(key: string, t: Translate): string {
  const name = NAMES[key];
  // None of these strings takes a value.
  return name === undefined ? key.replaceAll("-", " ") : (t as (k: StringKey) => string)(name);
}

/** The edition's waves by category, in the ranking's order; categories by their first wave. */
export function byCategory(ranking: readonly RankRow[]): Map<string, RankRow[]> {
  const groups = new Map<string, RankRow[]>();
  for (const row of ranking) {
    if (row.category === null) continue;
    groups.set(row.category, [...(groups.get(row.category) ?? []), row]);
  }
  return groups;
}
