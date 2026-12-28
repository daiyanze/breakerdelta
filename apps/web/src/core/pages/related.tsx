/** @jsxImportSource dicra */
/**
 * "Read next" at the end of the topic page (#128; owner, 2026-12-22): the
 * topic's related waves that are up, in the order the read model gives them.
 * A related wave holds neither its sources nor its last day, so the
 * edition's ranking does: one the ranking does not list has no chart and no
 * line.
 *
 * On the page of a topic with no summary yet the waves go by their sources'
 * own headlines: board 51, "No model-written text anywhere on the page". On
 * any other page they have their own headlines. A `TopicRef` does not say
 * whether its topic's summary was withdrawn, so this cannot tell; the query
 * layer (#57) has to give such a topic no headlines.
 */
import type { Edition, Language, SiteMeta, TopicPage } from "@bd/contracts";
import { NextWaves } from "@bd/ui/patterns";
import type { JSX } from "dicra/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { Translate } from "../strings/index.ts";
import { headline } from "./front.tsx";
import { metaLine } from "./sheet-page.tsx";

/** The section; null when no related wave is up. */
export function nextWaves(
  topic: Pick<TopicPage, "slug" | "related" | "summary">,
  edition: Edition | null,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
): JSX.Element | null {
  const ranking = edition?.ranking ?? [];
  // How many the read model gives is the setting `relatedWaves`.
  const up = topic.related.filter((r) => r.state === "up" && r.slug !== topic.slug);
  if (up.length === 0) return null;
  return (
    <NextWaves
      id="next-waves"
      stacked
      title={t("next.title")}
      points={Math.max(1, ...ranking.map((row) => row.trend.length))}
      waves={up.map((ref) => {
        const row = ranking.find((r) => r.slug === ref.slug);
        return {
          href: pathIn(`/topic/${ref.slug}`, lang, meta),
          title: topic.summary.status === "none" ? ref.sourceHeadline : headline(ref, lang),
          height: ref.height,
          ...(row === undefined ? {} : { trend: row.trend, meta: metaLine(row, t) }),
        };
      })}
    />
  );
}
