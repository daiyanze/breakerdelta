/** @jsxImportSource preact */
/**
 * The latest front page's mosaic (owner, 2026-12-19, design "B2"; `Mosaic`
 * in `@bd/ui`): the edition's eleven tallest waves as tiles, the lead and
 * the six after it with the wave's news image when the site shows them
 * (ADR 0031; owner, 2026-12-20, design "J"), the subscribe
 * form and the way to every wave of today as two tiles among them
 * (owner, 2026-12-20: where the earlier editions and the countdown were),
 * and the waves after them as a list. Every figure is the edition's own (`RankRow`): a
 * tile's ground follows `formedAt` and `change24h`, nothing is decided
 * here. The form is the footer's, with the tile's own heading and Breaker
 * carrying the letter; it shows the answer to a post (#81), and the
 * footer's form then rests.
 */
import type { Edition, Language, RankRow, SiteMeta } from "@bd/contracts";
import { MOSAIC_TILES, Mosaic, type MosaicStory, type MosaicTone } from "@bd/ui/patterns";
import type { VNode } from "preact";
import { pathIn } from "../languages.ts";
import type { Translate } from "../strings/index.ts";
import { type FooterAnswer, subscribeForm } from "./footer.tsx";
import { dayIn, headline, shortTitle } from "./front.tsx";
import { editionDay } from "./newsstand.tsx";
import { WAVES_PATH } from "./waves-path.ts";

/** The subscribe tile's field. */
export const MOSAIC_FIELD = "mosaic-email";

interface Told {
  tone: MosaicTone;
  /** The rounded 24-hour change; null for a wave that was not up 24 hours ago. */
  percent: number | null;
}

/** Formed today (in the site's time zone): new. Down over 24 hours, as shown rounded: fading. */
function told(row: RankRow, edition: Edition, timeZone: string): Told {
  const percent = row.change24h === null ? null : Math.round(row.change24h);
  if (dayIn(row.formedAt, timeZone) === dayIn(edition.startsAt, timeZone)) {
    return { tone: "new", percent };
  }
  return { tone: percent !== null && percent < 0 ? "fading" : "up", percent };
}

function delta({ tone, percent }: Told, t: Translate): string {
  if (tone === "new") return t("mosaic.new");
  if (percent === null || percent === 0) return "";
  return percent > 0 ? t("mosaic.up", { percent }) : t("mosaic.down", { percent: -percent });
}

function heightLabel({ tone, percent }: Told, t: Translate): string {
  if (tone === "new") return t("mosaic.height.new");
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
    const is = told(row, edition, meta.timeZone);
    const body = row.summaries.find((s) => s.lang === lang);
    // The wave's image (ADR 0031): null when it has none, it is hidden, or `newsImages` is off.
    const image = row.image;
    return {
      href: href(row),
      title: headline(row, lang),
      height: row.height,
      tone: is.tone,
      delta: delta(is, t),
      meta: t("mosaic.meta", { sources: row.sourceCount, echoes: row.echoCount }),
      // The summary in the page's language only: a tile never mixes languages under one headline.
      ...(body === undefined ? {} : { summary: body }),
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
  // After the tiles: up to the rows the index setting allows, by rank. An
  // earlier edition has no ranking page, so its list holds every other wave.
  const shown = latest
    ? Math.max(meta.indexShown, meta.indexFillRows, MOSAIC_TILES)
    : edition.ranking.length;
  const after = edition.ranking.slice(MOSAIC_TILES, shown);
  // The second tile: every wave of today on the ranking page; on an
  // earlier edition's page, the way back to the latest one.
  const all = latest
    ? { href: pathIn(WAVES_PATH, lang, meta), text: t("mosaic.all") }
    : { href: pathIn("/", lang, meta), text: t("newsstand.back") };
  return (
    <Mosaic
      name={t("front.name")}
      lead={{
        ...story(top),
        flag: t("mosaic.flag"),
        kicker: latest
          ? t("mosaic.kicker", { label: edition.label })
          : t("mosaic.kicker.past", {
              label: edition.label,
              day: editionDay(edition.startsAt, meta.timeZone, t),
            }),
        heightLabel: heightLabel(told(top, edition, meta.timeZone), t),
      }}
      stories={rest.slice(0, MOSAIC_TILES - 1).map(story)}
      {...(form === undefined
        ? {}
        : {
            subscribe: {
              ...form,
              id: MOSAIC_FIELD,
              label: t("mosaic.subscribe"),
              ...(answer === undefined ? {} : answer),
            },
          })}
      all={all}
      {...(after.length === 0
        ? {}
        : {
            more: {
              title: t("mosaic.more"),
              note: t("mosaic.more.note", {
                from: MOSAIC_TILES + 1,
                to: MOSAIC_TILES + after.length,
                count: edition.ranking.length,
              }),
              rows: after.map((row) => {
                // A row keeps its image: the first after the tiles are small tiles with it.
                const { meta: _meta, summary: _summary, ...s } = story(row);
                return { ...s, title: shortTitle(row, lang) };
              }),
              // With the form in the last tile, the list has the link the tile would.
              ...(form === undefined ? {} : { all }),
            },
          })}
    />
  );
}
