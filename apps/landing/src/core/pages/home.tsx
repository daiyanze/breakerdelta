/** @jsxImportSource dicranum */
/**
 * The landing page's front page in one language (owner, 2026-12-28; ADR
 * 0026, #484): the nameplate in a `<header>` outside `<main>`, so the skip
 * link skips it, then the page set as one newspaper front page
 * (`LandingFront`): the banner headline, the article on how a wave is
 * measured beside the first live beat's tallest wave, today's news from
 * that beat's board beside the subscription coupon, the sea report beside
 * the three notices (the read API, the MCP address, running your own),
 * and the index of beats and pages. Everything from the board is left out
 * when the board did not answer (ADR 0026, section 4). The coupon holds
 * the subscribe form, with its answer when the page answers a post of it;
 * the footer has none (owner, 2026-12-27).
 */
import { type Edition, LANGUAGE_TAGS, type Language, type RankRow } from "@bd/contracts";
import {
  type FrontHeadline,
  type FrontStory,
  LandingFront,
  type LandingFrontProps,
  SubscribeForm,
} from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import type { Beat } from "../beats.ts";
import { beatFront, beatPath, docsIn, REPOSITORY, RUN_COMMAND } from "../links.ts";
import { BOARD_PATH } from "../live.ts";
import type { LiveBeat } from "../routes.ts";
import { type Translate, translator } from "../strings/index.ts";
import type { SignupResult } from "../subscribe.ts";
import { ABOUT_PATH, landingFooter, signupForm } from "./footer.tsx";
import { landingData, landingHead } from "./head.tsx";
import { landingMasthead } from "./masthead.tsx";

export interface HomeContext {
  lang: Language;
  /** The request's origin: the page is indexed only at the official one (`LANDING`). */
  origin: string;
  /** The beat the first screen opens: the first live one (`liveBeats`). */
  beat: Beat;
  /** Every live beat with its board, in the list's order; the first is `beat`. */
  live: readonly LiveBeat[];
  /** Every beat in the list, for the footer's form. */
  beats: readonly Beat[];
  /** The answer to the footer form's post this page answers. */
  result?: SignupResult;
  /** Now (epoch ms). */
  now: number;
}

export function homePage(ctx: HomeContext): JSX.Element {
  const { lang, beat } = ctx;
  const t = translator(lang);
  const meta = { title: t("landing.title"), description: t("landing.intro") };
  const first = ctx.live[0] ?? { beat, board: null };
  const form = signupForm({
    lang,
    beats: ctx.beats,
    now: ctx.now,
    ...(ctx.result === undefined ? {} : { result: ctx.result }),
  });
  return (
    <Document
      lang={lang}
      title={meta.title}
      skip={t("skip.main")}
      head={landingHead("/", lang, ctx.origin, meta)}
      data={landingData("/", lang, meta)}
    >
      {landingMasthead(lang, { front: { now: ctx.now } })}
      <main class="page" id={MAIN_ID} tabindex={-1}>
        <LandingFront
          banner={[t("landing.front.banner.1"), t("landing.front.banner.2")]}
          deck={t("landing.front.deck")}
          article={{
            title: t("landing.front.article.title"),
            paragraphs: [
              t("landing.front.article.1"),
              t("landing.front.article.2"),
              t("landing.front.article.3"),
            ],
            actions: [
              {
                href: beatFront(beat.origin, lang),
                label: t("landing.cta.beat", { beat: beat.name[lang] }),
              },
              {
                href: `${beatPath(beat.origin, ABOUT_PATH, lang)}#height`,
                label: t("landing.front.height"),
              },
            ],
          }}
          {...(first.board === null ? {} : fromBoard(first.board, first.beat, lang, t))}
          coupon={{
            title: t("landing.front.coupon"),
            fine: t("landing.front.coupon.fine"),
            ...(form === null
              ? {
                  text: t("landing.front.coupon.none"),
                  feed: { href: beatPath(beat.origin, "/feed.xml", lang), label: t("footer.feed") },
                }
              : {
                  form: (
                    <SubscribeForm id={FORM_ID} {...form} label={t("landing.front.coupon.text")} />
                  ),
                }),
          }}
          notices={{
            title: t("landing.front.notices"),
            items: [
              {
                title: t("landing.front.api.title"),
                text: t("landing.front.api.text"),
                code: `curl ${beat.origin}${BOARD_PATH}`,
                codeLabel: t("landing.run.command"),
              },
              {
                title: t("landing.front.mcp.title"),
                text: t("landing.front.mcp.text"),
                code: `${beat.origin}/mcp`,
                codeLabel: t("landing.front.address"),
              },
              {
                title: t("landing.front.own.title"),
                text: t("landing.front.own.text"),
                code: RUN_COMMAND,
                codeLabel: t("landing.run.command"),
              },
            ],
            copy: {
              label: t("landing.front.copy"),
              copied: t("topic.copied"),
              failed: t("landing.front.notCopied"),
            },
          }}
          index={{
            title: t("landing.front.index"),
            rows: [
              ...ctx.live.map(({ beat: one }) => ({
                link: { href: beatFront(one.origin, lang), label: one.name[lang] },
                note: one.line[lang],
                live: t("landing.beat.live"),
              })),
              {
                link: { href: REPOSITORY, label: t("landing.own.title") },
                note: t("landing.own.link"),
              },
              {
                link: {
                  href: beatPath(beat.origin, "/reports", lang),
                  label: t("landing.front.reports"),
                },
                note: t("landing.front.reports.note"),
              },
              {
                link: { href: docsIn(lang), label: t("footer.docs") },
                note: t("landing.front.docs.note"),
              },
            ],
          }}
        />
      </main>
      {landingFooter({ lang, beat, now: ctx.now })}
    </Document>
  );
}

/** The id of the coupon's address field. */
export const FORM_ID = "subscribe-email";

/** How many stories today's news shows after the lead. */
const MORE_STORIES = 4;

/** How many hourly runs a full day of a wave's `trend` holds (`trendHours`' default). */
const TREND_POINTS = 24;

/** The model headline in `lang` when there is one, else the source's own, in its language (the site's `headline`). */
function headlineOf(row: RankRow, beat: Beat, lang: Language): FrontHeadline {
  const href = beatPath(beat.origin, `/topic/${row.slug}`, lang);
  const own = row.headlines.find((h) => h.lang === lang);
  if (own !== undefined) return { text: own.text, href };
  const source = row.sourceHeadline;
  return source.lang === "und"
    ? { text: source.text, href }
    : { text: source.text, lang: source.lang, href };
}

/**
 * What the board gives the page: the picture of its tallest wave (its
 * heights over the last day, `trend`), today's news (the lead with its
 * summary in the page's language when it has one, then the next four) and
 * the sea report's figures. Heights are whole and ungrouped, as on the
 * site's ranking. With no wave up, only the sea report.
 */
function fromBoard(
  board: Edition,
  beat: Beat,
  lang: Language,
  t: Translate,
): Pick<LandingFrontProps, "wave" | "news" | "sea"> {
  const number = new Intl.NumberFormat(LANGUAGE_TAGS[lang], { maximumFractionDigits: 0 });
  const height = (h: number) => String(Math.round(h));
  const metaOf = (row: RankRow) =>
    t("mosaic.meta", {
      sources: number.format(row.sourceCount),
      echoes: number.format(row.echoCount),
    });
  const story = (row: RankRow): FrontStory => ({
    headline: headlineOf(row, beat, lang),
    meta: metaOf(row),
  });
  const [tallest, ...rest] = board.ranking;
  const figures = [
    { value: number.format(board.waveCount), label: t("landing.beat.waves") },
    { value: number.format(board.formedToday), label: t("landing.beat.formed") },
  ];
  const sea = {
    title: t("landing.front.sea"),
    note: t(`landing.front.sea.${board.seaState}`),
  };
  if (tallest === undefined) return { sea: { ...sea, figures } };
  const summary = tallest.summaries.find((s) => s.lang === lang)?.text;
  return {
    wave: {
      label: t("landing.front.wave.label"),
      kicker: t("landing.front.wave.kicker"),
      headline: headlineOf(tallest, beat, lang),
      stamp: t("landing.front.wave.stamp"),
      facts: [metaOf(tallest), t("landing.front.wave.height", { height: height(tallest.height) })],
      trend: tallest.trend,
      points: TREND_POINTS,
      caption: t("landing.front.wave.caption"),
    },
    news: {
      title: t("landing.front.news"),
      lead: { ...story(tallest), ...(summary === undefined ? {} : { summary }) },
      more: rest.slice(0, MORE_STORIES).map(story),
      front: { href: beatFront(beat.origin, lang), label: t("landing.beat.front") },
    },
    sea: {
      ...sea,
      figures: [...figures, { value: height(tallest.height), label: t("landing.beat.tallest") }],
    },
  };
}
