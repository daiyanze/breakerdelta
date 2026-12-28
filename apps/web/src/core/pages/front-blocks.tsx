/** @jsxImportSource dicra */
/**
 * The blocks under an edition's news (owner, 2026-12-22; `FrontBlocks` in
 * `@bd/ui`): the waves this site had before the mainstream press, and the
 * new launches. Each says what the data already says: hours and order are
 * the read contracts', and a block with nothing in it is left out. The
 * report's guide, the week's tallest waves and each section's top wave
 * left the front page with the newspaper sheet (owner, 2026-12-27: the
 * front page is news only; a section has its own page).
 */
import type { Edition, Language, RankRow } from "@bd/contracts";
import { FrontBlocks, type FrontBlocksProps } from "@bd/ui/patterns";
import type { JSX } from "dicra/jsx-runtime";
import type { Translate } from "../strings/index.ts";
import { shortTitle } from "./front.tsx";

type Href = (row: RankRow) => string;

/** How many items each block shows: the design's rows. */
const EARLY = 4;
const LAUNCHES = 6;

/** The waves seen here at least an hour before the first mainstream outlet, the longest first. */
function early(edition: Edition, lang: Language, t: Translate, href: Href) {
  const items = edition.ranking
    .map((row) => ({ row, hours: Math.round(row.event?.leadHours ?? 0) }))
    .filter(({ hours }) => hours >= 1)
    .sort((a, b) => b.hours - a.hours || a.row.rank - b.row.rank)
    .slice(0, EARLY)
    .map(({ row, hours }) => ({ href: href(row), hours, title: shortTitle(row, lang) }));
  return items.length === 0
    ? {}
    : { early: { title: t("early.title"), unit: t("early.unit"), items } };
}

/** The new launches (新品), in the order code ranked them; their anchor is the section bar's. */
function launches(edition: Edition, lang: Language, t: Translate) {
  if (edition.launches.length === 0) return {};
  return {
    launches: {
      id: "band-launches",
      title: t("launches.name"),
      items: edition.launches.slice(0, LAUNCHES).map((launch) => {
        const note = launch.notes.find((n) => n.lang === lang);
        return {
          href: launch.url,
          title: launch.sourceHeadline,
          ...(note === undefined ? {} : { note }),
          meta:
            launch.heat === null
              ? launch.groupName
              : t("launches.heat", { group: launch.groupName, heat: Math.round(launch.heat) }),
        };
      }),
    },
  };
}

/** The blocks under an edition's news. Null when it has neither. */
export function frontBlocks(
  edition: Edition,
  lang: Language,
  t: Translate,
  href: Href,
): JSX.Element | null {
  const props: FrontBlocksProps = {
    ...early(edition, lang, t, href),
    ...launches(edition, lang, t),
  };
  return Object.keys(props).length === 0 ? null : <FrontBlocks {...props} />;
}
