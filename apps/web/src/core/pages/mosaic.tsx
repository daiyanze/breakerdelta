/** @jsxImportSource preact */
/**
 * The front page's news (owner, 2026-12-22; `Mosaic` in `@bd/ui`): the
 * edition's tallest wave, then the waves that are rising, in the ranking's
 * order: a grid of stories with the subscribe form, and a list of the ones
 * after them. A wave that is level or going out is not among them; the link
 * under them leads to every wave. When none is rising, and on an earlier
 * edition's page, the waves after the lead stand there as they rank. Every
 * figure is the edition's own (`RankRow`): nothing is decided here but what
 * to show first. The form is the footer's, with the tile's own heading; it
 * shows the answer to a post (#81), and the footer's form then rests.
 */
import type { Edition, Language, RankRow, SiteMeta } from "@bd/contracts";
import { MOSAIC_ROWS, MOSAIC_STORIES, Mosaic, type MosaicStory } from "@bd/ui/patterns";
import type { VNode } from "preact";
import { API_PREFIX } from "../api.ts";
import { pathIn } from "../languages.ts";
import type { Translate } from "../strings/index.ts";
import { answered, type FooterAnswer, subscribeForm } from "./footer.tsx";
import { dayIn, headline, shortTitle } from "./front.tsx";
import { editionDay } from "./newsstand.tsx";
import { firstSentence } from "./sentence.ts";
import { WAVES_PATH } from "./waves-path.ts";

/** The subscribe tile's field. */
export const MOSAIC_FIELD = "mosaic-email";

/** The 24-hour change as it is shown, rounded; null for a wave that was not up 24 hours ago. */
const percentOf = (row: RankRow) => (row.change24h === null ? null : Math.round(row.change24h));

/** Up over 24 hours, or not up 24 hours ago. */
const rising = (row: RankRow) => {
  const percent = percentOf(row);
  return percent === null || percent > 0;
};

/** "6 sources, up 119%"; the sources alone for a level or a new wave. */
export function metaLine(row: RankRow, t: Translate): string {
  const sources = row.sourceCount;
  const percent = percentOf(row);
  if (percent === null || percent === 0) return t("mosaic.sources", { sources });
  return percent > 0
    ? t("mosaic.sources.up", { sources, percent })
    : t("mosaic.sources.down", { sources, percent: -percent });
}

/** How the lead's number moved: new for one formed on the edition's day, in the site's time zone. */
function heightLabel(row: RankRow, edition: Edition, timeZone: string, t: Translate): string {
  if (dayIn(row.formedAt, timeZone) === dayIn(edition.startsAt, timeZone)) {
    return t("mosaic.height.new");
  }
  const percent = percentOf(row);
  if (percent === null || percent === 0) return t("mosaic.height");
  return percent > 0
    ? t("mosaic.height.up", { percent })
    : t("mosaic.height.down", { percent: -percent });
}

export function mosaic(
  edition: Edition,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
  href: (row: RankRow) => string,
  answer?: FooterAnswer,
): VNode | null {
  const [top, ...rest] = edition.ranking;
  if (top === undefined) return null;
  const story = (row: RankRow): MosaicStory => {
    // In the page's language only: a story never mixes languages under one headline.
    const body = row.summaries.find((s) => s.lang === lang);
    // The wave's image (ADR 0031): null when it has none, it is hidden, or `newsImages` is off.
    const image = row.image;
    return {
      href: href(row),
      title: headline(row, lang),
      height: row.height,
      trend: row.trend,
      meta: metaLine(row, t),
      peek: {
        api: `${API_PREFIX}/topics/${encodeURIComponent(row.slug)}`,
        label: t("mosaic.peek", { title: shortTitle(row, lang).text }),
      },
      ...(body === undefined
        ? {}
        : { summary: { text: firstSentence(body.text, lang), lang: body.lang } }),
      ...(image === null
        ? {}
        : {
            image: {
              src: image.url,
              width: image.width,
              height: image.height,
              credit: { text: t("newsImage.credit", { host: image.host }), href: image.echoUrl },
            },
          }),
    };
  };
  const form = subscribeForm(lang, meta);
  const latest = edition.slot === meta.lastSlot;
  const up = latest ? rest.filter(rising) : [];
  const waves = up.length === 0 ? rest : up;
  // With no form a sixth story takes its place in the grid.
  const inGrid = form === undefined ? MOSAIC_STORIES + 1 : MOSAIC_STORIES;
  // The index settings bound how many waves the latest page shows, the lead
  // included; an earlier edition has no ranking page, so it lists them all.
  const shown = latest
    ? Math.max(meta.indexShown, Math.min(meta.indexFillRows, 1 + inGrid + MOSAIC_ROWS)) - 1
    : waves.length;
  return (
    <Mosaic
      name={t("front.name")}
      lead={{
        ...story(top),
        // How it moved is beside its number.
        meta: t("mosaic.sources", { sources: top.sourceCount }),
        ...(latest
          ? {}
          : {
              kicker: t("mosaic.kicker.past", {
                label: edition.label,
                day: editionDay(edition.startsAt, meta.timeZone, t),
              }),
            }),
        heightLabel: heightLabel(top, edition, meta.timeZone, t),
      }}
      title={t(up.length === 0 ? "mosaic.more" : "mosaic.rising")}
      stories={waves.slice(0, inGrid).map(story)}
      rows={waves.slice(inGrid, Math.max(shown, inGrid)).map((row) => ({
        href: href(row),
        title: shortTitle(row, lang),
        height: row.height,
      }))}
      peek={{
        until: edition.startsAt,
        more: t("mosaic.peek.more", { count: "{count}" }),
        lang,
        timeZone: meta.timeZone,
      }}
      points={Math.max(...edition.ranking.map((row) => row.trend.length))}
      {...(form === undefined
        ? {}
        : {
            subscribe: answered(
              { ...form, id: MOSAIC_FIELD, label: t("mosaic.subscribe") },
              answer,
            ),
          })}
      all={
        latest
          ? {
              href: pathIn(WAVES_PATH, lang, meta),
              text:
                edition.ranking.length === 1
                  ? t("mosaic.all.one")
                  : t("mosaic.all", { count: edition.ranking.length }),
            }
          : { href: pathIn("/", lang, meta), text: t("newsstand.back") }
      }
    />
  );
}
