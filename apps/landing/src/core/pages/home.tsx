/** @jsxImportSource dicranum */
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
  origin: string;
  beat: Beat;
  live: readonly LiveBeat[];
  beats: readonly Beat[];
  result?: SignupResult;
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

export const FORM_ID = "subscribe-email";

const MORE_STORIES = 4;

const TREND_POINTS = 24;

function headlineOf(row: RankRow, beat: Beat, lang: Language): FrontHeadline {
  const href = beatPath(beat.origin, `/topic/${row.slug}`, lang);
  const own = row.headlines.find((h) => h.lang === lang);
  if (own !== undefined) return { text: own.text, href };
  const source = row.sourceHeadline;
  return source.lang === "und"
    ? { text: source.text, href }
    : { text: source.text, lang: source.lang, href };
}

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
