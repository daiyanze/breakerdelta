/** @jsxImportSource preact */
/**
 * The latest front page's categories block (owner, 2026-12-20;
 * `Categories` in `@bd/ui`): the edition's waves grouped by the category
 * each topic was given when it was made (#655, `RankRow.category`).
 * Nothing is decided here: a category's waves keep the ranking's order,
 * and the categories are in the order of their tallest wave. A wave with
 * no category is in no group; with no category on any wave there is no
 * block.
 */
import type { Edition, Language, RankRow, SiteMeta } from "@bd/contracts";
import { Categories, SectionNav } from "@bd/ui/patterns";
import type { VNode } from "preact";
import type { StringKey, Translate } from "../strings/index.ts";
import { dayIn, headline, shortTitle } from "./front.tsx";

/** The names of the categories the settings offer by default (`topicCategories`). */
const NAMES: Readonly<Record<string, StringKey>> = {
  models: "category.models",
  agents: "category.agents",
  "developer-tools": "category.developer-tools",
  "open-source": "category.open-source",
  research: "category.research",
  "infrastructure-chips": "category.infrastructure-chips",
  security: "category.security",
  "policy-business": "category.policy-business",
};

/** The id of a category's item in the block: where the section bar's link leads. */
export const sectionId = (key: string) => `section-${key}`;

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

export function categories(
  edition: Edition,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
  href: (row: RankRow) => string,
): VNode | null {
  const groups = byCategory(edition.ranking);
  if (groups.size === 0) return null;
  const today = dayIn(edition.startsAt, meta.timeZone);
  return (
    <Categories
      title={t("categories.title")}
      note={t(groups.size === 1 ? "categories.note.one" : "categories.note", {
        count: groups.size,
      })}
      categories={[...groups].map(([key, rows]) => ({
        key,
        id: sectionId(key),
        name: categoryName(key, t),
        count: t(rows.length === 1 ? "categories.count.one" : "categories.count", {
          count: rows.length,
        }),
        waves: rows.map((row) => ({
          href: href(row),
          title: shortTitle(row, lang),
          height: row.height,
          isNew: dayIn(row.formedAt, meta.timeZone) === today,
        })),
      }))}
    />
  );
}

/**
 * The section bar over the latest front page's news (owner, 2026-12-20;
 * `SectionNav` in `@bd/ui`): the categories that have a wave in the
 * edition, each a link to its item in the categories block
 * (`sectionId`), with its tallest wave, that wave's summary and its next
 * waves in the panel. Unlike the block,
 * the bar keeps one order from edition to edition, so a name stays where
 * a reader found it: the default categories in their own order (`NAMES`),
 * then an owner's other keys by name.
 */
export function sectionNav(
  edition: Edition,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
  href: (row: RankRow) => string,
): VNode | null {
  const groups = byCategory(edition.ranking);
  // The 新品 section first (owner, 2026-12-21): launches, not waves, so no numbers.
  const launches = edition.launches;
  const launchSection =
    launches.length === 0
      ? []
      : [
          {
            key: "launches",
            name: t("launches.name"),
            href: "#band-launches",
            toggle: t("launches.toggle"),
            count: t(launches.length === 1 ? "launches.count.one" : "launches.count", {
              count: launches.length,
            }),
            all: t("launches.all"),
            leadLabel: t("launches.lead"),
            moreLabel: t("launches.more"),
            waves: launches.map((l) => ({
              href: l.url,
              title: { text: l.sourceHeadline.text, lang: l.sourceHeadline.lang },
              isNew: false,
            })),
          },
        ];
  if (groups.size === 0 && launchSection.length === 0) return null;
  const order = Object.keys(NAMES);
  const place = (key: string) => (order.includes(key) ? order.indexOf(key) : order.length);
  const keys = [...groups.keys()].sort(
    (a, b) => place(a) - place(b) || (a < b ? -1 : a > b ? 1 : 0),
  );
  const today = dayIn(edition.startsAt, meta.timeZone);
  return (
    <SectionNav
      label={t("categories.title")}
      leadLabel={t("categories.lead")}
      moreLabel={t("categories.more")}
      heightLabel={t("mosaic.height")}
      sections={[
        ...launchSection,
        ...keys.map((key) => {
          const rows = groups.get(key) ?? [];
          return {
            key,
            name: categoryName(key, t),
            href: `#${sectionId(key)}`,
            toggle: t("categories.open", { name: categoryName(key, t) }),
            count: t(rows.length === 1 ? "categories.count.one" : "categories.count", {
              count: rows.length,
            }),
            all: t("categories.all"),
            waves: rows.map((row) => {
              // In the page's language only, as on a tile (`mosaic.tsx`).
              const summary = row.summaries.find((s) => s.lang === lang);
              return {
                href: href(row),
                // The panel has the room for the whole headline.
                title: headline(row, lang),
                height: row.height,
                isNew: dayIn(row.formedAt, meta.timeZone) === today,
                ...(summary === undefined ? {} : { summary }),
              };
            }),
          };
        }),
      ]}
    />
  );
}
