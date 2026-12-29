import type { RankRow } from "@bd/contracts";
import type { StringKey, Translate } from "../strings/index.ts";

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

export const sectionPath = (key: string) => `/section/${key}`;

export function categoryName(key: string, t: Translate): string {
  const name = NAMES[key];
  return name === undefined ? key.replaceAll("-", " ") : (t as (k: StringKey) => string)(name);
}

export function byCategory(ranking: readonly RankRow[]): Map<string, RankRow[]> {
  const groups = new Map<string, RankRow[]>();
  for (const row of ranking) {
    if (row.category === null) continue;
    groups.set(row.category, [...(groups.get(row.category) ?? []), row]);
  }
  return groups;
}
