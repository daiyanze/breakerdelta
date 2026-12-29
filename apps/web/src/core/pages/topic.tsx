/** @jsxImportSource dicra */
/**
 * The topic page, `/topic/<slug>` (owner, 2026-12-22, the redesign): the
 * headline with the summary and the news image (`topicHeader`,
 * `summary.tsx`), the wave's height over time (`life.ts`), who had the story
 * first (`first-seen.ts`) and three waves to read next (`related.tsx`).
 *
 * Later in its life (#151): a flat topic says so under the headline, and its
 * chart starts at its peak. A topic others were merged into names each there.
 *
 * A slug no topic has is a 404. One that was merged into another topic
 * moves permanently to it, in the same language and with the same query.
 * With no published summary (withdrawn or none) the header names the topic
 * by its first source's own headline (`named`): the model's headlines are
 * the summary's titles.
 */
import type { Language, RankRow, SiteMeta, TopicPage } from "@bd/contracts";
import {
  FirstSeen,
  StorySheet,
  TopicHeader,
  type TopicHeaderProps,
  type TopicNoteRun,
  WaveLife,
} from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import { topicTag } from "../cache.ts";
import { cardPath } from "../card-path.ts";
import { pathIn } from "../languages.ts";
import type { RouteContext, RouteResult } from "../routes.ts";
import { type StringKey, type Translate, translator } from "../strings/index.ts";
import { categoryName, NAMES, sectionPath } from "./categories.ts";
import { stampDate } from "./dates.ts";
import { spanText } from "./first-seen.ts";
import { siteFooter } from "./footer.tsx";
import { headline } from "./front.tsx";
import { organizationId, pageLanguages, siteBase } from "./head.tsx";
import { importedTopicPage } from "./imported.tsx";
import { pageMasthead } from "./masthead.tsx";
import { firstSentence } from "./sentence.ts";
import {
  storyChart,
  storyFirst,
  storyPager,
  storyReports,
  storySame,
  storySources,
} from "./story.ts";
import { localTime, pageStrip } from "./strip.tsx";
import { named, topicSummary } from "./summary.tsx";

export const topicPath = (slug: string) => `/topic/${slug}`;

/**
 * The topic as JSON: the topic read model's path in `/api/v1` (#68,
 * `../api.ts`), by the same slug. It holds every language, so it has no
 * language prefix.
 */
export const topicJsonPath = (slug: string) => `/api/v1/topics/${slug}`;

/** An instant as the strip shows it, in the site's time zone: "Nov 12, 18:00". */
export function stripTime(at: string, timeZone: string, t: Translate): string {
  const local = localTime(new Date(at), timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return t("topic.time", {
    month: t(`month.short.${local.month}`),
    day: local.day,
    time: `${pad(local.hour)}:${pad(local.minute)}`,
  });
}

/** The words v2 uses for a flat topic, and radar's for an ebbing or closed one (ADR 0038). */
const EBB = {
  "life.event.went_flat": "life.event.ebbed",
  "topic.wentFlat": "topic.ebbed",
  "topic.wentFlat.undated": "topic.ebbed.undated",
} as const satisfies Partial<Record<StringKey, StringKey>>;
const CLOSED = {
  ...EBB,
  "topic.wentFlat": "topic.closedNote",
  "topic.wentFlat.undated": "topic.closedNote",
} as const satisfies Partial<Record<StringKey, StringKey>>;

/**
 * `t` with radar's words where v2 says "flat" (ADR 0038, section 7): an
 * ebbing wave is 退潮, a closed one is closed. A topic with no radar facts
 * (`waveAlgorithm` `v2`) keeps v2's words.
 */
export function eventWords(topic: Pick<TopicPage, "event">, t: Translate): Translate {
  const state = topic.event?.state;
  const words: Partial<Record<StringKey, StringKey>> | null =
    state === "ebb" ? EBB : state === "closed" ? CLOSED : null;
  if (words === null) return t;
  const plain = t as (key: StringKey, ...values: unknown[]) => string;
  return ((key: StringKey, ...values: unknown[]) =>
    plain(words[key] ?? key, ...values)) as Translate;
}

/**
 * The lines under the headline (board 44): that a flat topic went flat,
 * then each topic merged into this one, oldest first. A merged topic is
 * named by its short title in `lang`, else by its first source's own
 * headline, in that headline's language. Short titles are the model's: with
 * no published summary the page shows none of its words (`named`), so the
 * source's headline names it.
 */
export function topicNotes(
  topic: Pick<TopicPage, "state" | "wentFlatAt" | "mergedFrom" | "summary">,
  date: (at: string) => string,
  lang: Language,
  t: Translate,
): TopicNoteRun[][] {
  const flat =
    topic.state !== "flat"
      ? []
      : [
          [
            topic.wentFlatAt === null
              ? t("topic.wentFlat.undated")
              : t("topic.wentFlat", { date: date(topic.wentFlatAt) }),
          ],
        ];
  const merged = topic.mergedFrom.map((m): TopicNoteRun[] => {
    const titles = topic.summary.status === "published" ? m.shortTitles : [];
    const name = titles.find((s) => s.lang === lang) ?? m.sourceHeadline;
    const values = { name: "{name}", date: date(m.mergedAt), count: m.echoCount };
    const text = t(m.echoCount === 1 ? "topic.merged.one" : "topic.merged.other", values);
    const [before = "", after = ""] = text.split("{name}");
    return [before, { text: name.text, lang: name.lang }, after];
  });
  return [...flat, ...merged];
}

/** The header of `topic` in `lang`, without the share card's button. */
export function topicHeader(
  topic: TopicPage,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
): TopicHeaderProps {
  const date = (at: string) => stampDate(at, lang, meta.timeZone);
  const notes = topicNotes(topic, date, lang, t);
  // The wave's image (ADR 0031): null when it has none, it is hidden, or `newsImages` is off.
  const { image } = topic;
  return {
    id: "topic-title",
    title: headline(topic, lang),
    ...(notes.length === 0 ? {} : { notes }),
    summary: topicSummary(topic, meta, lang, t),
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
    copy: {
      path: pathIn(topicPath(topic.slug), lang, meta),
      label: t("topic.copy"),
      copied: t("topic.copied"),
      failed: t("topic.notCopied"),
    },
    json: { href: topicJsonPath(topic.slug), label: t("topic.json") },
  };
}

/** The rail's facts (`StorySheet`): what the read model says of the wave, nothing computed here. */
export function storyFacts(
  topic: Pick<TopicPage, "state" | "height" | "peak" | "formedAt" | "leadTime">,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
): { label: string; value: string }[] {
  const date = (at: string) => stampDate(at, lang, meta.timeZone);
  const { toWave, toMedia } = topic.leadTime;
  return [
    ...(topic.state === "up"
      ? [{ label: t("story.height"), value: String(Math.round(topic.height)) }]
      : []),
    {
      label: t("story.peak"),
      value: t("story.peak.value", {
        height: Math.round(topic.peak.height),
        when: date(topic.peak.at),
      }),
    },
    { label: t("story.formed"), value: date(topic.formedAt) },
    { label: t("story.toWave"), value: spanText(toWave, t) },
    ...(toMedia === null || toMedia === 0
      ? []
      : [{ label: t("story.toMedia"), value: spanText(toMedia, t) }]),
  ];
}

/**
 * Reports a topic page's structured data names as `isBasedOn` (#647): a
 * bound on the page's size, like a page's length, not a pipeline rule.
 */
export const BASED_ON_MAX = 20;

/**
 * When the page last changed in substance (#647): its newest summary,
 * withdrawal or correction, else when the wave formed.
 */
export function modifiedAt(topic: TopicPage): string {
  const times = [
    topic.formedAt,
    ...topic.corrections.map((c) => c.at),
    topic.summary.status === "published" ? topic.summary.publishedAt : null,
    topic.summary.status === "withdrawn" ? topic.summary.withdrawnAt : null,
  ].filter((at): at is string => at !== null);
  return times.reduce((latest, at) => (Date.parse(at) > Date.parse(latest) ? at : latest));
}

export async function topicPage(ctx: RouteContext): Promise<RouteResult> {
  // Together: each statement is a round trip to D1 on Cloudflare (#514).
  const [lookup, meta, edition] = await Promise.all([
    ctx.queries.topic(ctx.params.slug ?? ""),
    ctx.queries.siteMeta(),
    ctx.queries.edition(),
  ]);
  if (lookup === null) return new Response("not found", { status: 404 });
  if (lookup.kind === "redirect") {
    const location = pathIn(topicPath(lookup.to), ctx.lang, meta) + ctx.url.search;
    return new Response(null, { status: 301, headers: { location } });
  }
  if (lookup.kind === "imported") {
    const t = translator(ctx.lang);
    return importedTopicPage(ctx, lookup.topic, meta, edition, (at) =>
      stripTime(at, meta.timeZone, t),
    );
  }
  const { topic } = lookup;
  const t = eventWords(topic, translator(ctx.lang));
  const { slug } = topic;
  // A page names only a card there is: the query layer may have none for it.
  // Without one, the preview image is the About card (`siteCardOf`).
  const shared = ctx.cards
    ? await ctx.queries.shareCard({ kind: "topic", slug, lang: ctx.lang })
    : null;
  const card = ctx.cards && shared !== null;
  const base = topicHeader(named(topic), meta, ctx.lang, t);
  const name = base.title ?? headline(topic, ctx.lang);
  const title = `${name.text} · ${meta.siteName}`;
  const languages = pageLanguages(ctx, meta, {
    title,
    description: t("meta.topic", {
      headline: name.text,
      sources: topic.sourceCount,
      echoes: topic.echoCount,
    }),
    type: "article",
    card: card ? cardPath(slug, ctx.lang, "landscape") : undefined,
    node: {
      "@type": "NewsArticle",
      headline: name.text,
      datePublished: topic.formedAt,
      dateModified: modifiedAt(topic),
      author: { "@id": organizationId(siteBase(ctx.url, meta)) },
      publisher: { "@id": organizationId(siteBase(ctx.url, meta)) },
      // The reports it rests on, by the URLs code mapped from echo IDs (invariant 2).
      isBasedOn: topic.clippings.slice(0, BASED_ON_MAX).map((c) => c.url),
    },
  });
  const header: TopicHeaderProps = {
    ...base,
    ...(card
      ? {
          save: {
            href: cardPath(slug, ctx.lang, "tall"),
            file: `${slug}-${ctx.lang}.png`,
            label: t("topic.save"),
          },
        }
      : {}),
  };
  // The sheet sets the headline over the columns; the header under it has none.
  const { title: _headline, ...rest } = header;
  // The summary's first sentence is the deck when more follows it; the text then starts after it.
  const whole = rest.summary.kind === "published" ? rest.summary.body : null;
  const opening = whole === null ? "" : firstSentence(whole.text, ctx.lang);
  const after = whole === null ? "" : whole.text.trim().slice(opening.length).trim();
  const decked = whole !== null && opening !== "" && after !== "";
  const story: typeof rest =
    decked && rest.summary.kind === "published" && whole !== null
      ? { ...rest, summary: { ...rest.summary, body: { ...whole, text: after } } }
      : rest;
  const href = (row: RankRow) => pathIn(topicPath(row.slug), ctx.lang, meta);
  const reports = storyReports(topic, meta.timeZone, t);
  const chart = storyChart(topic, meta, ctx.lang, t);
  const first = storyFirst(topic, meta.timeZone, t);
  const sources = storySources(topic, t);
  const same = storySame(topic, edition, ctx.lang, t, href);
  const pager = storyPager(topic, edition, ctx.lang, t, href);
  // The wave's section is its row's in the latest edition; a wave not in it has none here.
  const category = edition?.ranking.find((row) => row.slug === slug)?.category ?? null;
  return {
    document: (
      <Document
        sheet
        lang={ctx.lang}
        skip={t("skip.main")}
        title={title}
        head={languages.head}
        data={languages.data}
      >
        {pageMasthead({
          lang: ctx.lang,
          site: meta,
          here: ctx.url.origin,
          current: null,
          name: meta.siteName,
          strip: pageStrip(ctx, meta, edition, languages.menu),
        })}
        <main class="page" id={MAIN_ID} tabindex={-1}>
          <StorySheet
            id={base.id}
            {...(category === null
              ? {}
              : {
                  kicker: {
                    // Its page in the paper, where the section has one (`footer.tsx`'s index).
                    text:
                      category in NAMES
                        ? t("story.page", {
                            page: t("colophon.page", {
                              n: Object.keys(NAMES).indexOf(category) + 2,
                            }),
                            name: categoryName(category, t),
                          })
                        : categoryName(category, t),
                    href: pathIn(sectionPath(category), ctx.lang, meta),
                  },
                })}
            back={{ text: t("story.back"), href: pathIn("/", ctx.lang, meta) }}
            title={name}
            {...(decked && whole !== null ? { deck: { text: opening, lang: whole.lang } } : {})}
            byline={t("mosaic.meta", { sources: topic.sourceCount, echoes: topic.echoCount })}
            {...(chart === undefined ? {} : { chart })}
            factsName={t("story.facts")}
            facts={storyFacts(topic, meta, ctx.lang, t)}
            {...(first === undefined ? {} : { first })}
            {...(sources === undefined ? {} : { sources })}
            {...(same === undefined ? {} : { same })}
            {...(reports === undefined ? {} : { reports })}
            {...(pager === undefined ? {} : { pager })}
          >
            <TopicHeader {...story} />
          </StorySheet>
        </main>
        {siteFooter(ctx, meta, edition)}
      </Document>
    ),
    // The page cache drops it when a run changes this topic (#70).
    headers: { "cache-tag": topicTag(topic.id) },
  };
}
