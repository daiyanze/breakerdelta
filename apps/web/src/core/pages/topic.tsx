/** @jsxImportSource dicranum */
import type { Language, RankRow, SiteMeta, TopicPage } from "@bd/contracts";
import { StorySheet, TopicHeader, type TopicHeaderProps, type TopicNoteRun } from "@bd/ui/patterns";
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

export const topicJsonPath = (slug: string) => `/api/v1/topics/${slug}`;

export function stripTime(at: string, timeZone: string, t: Translate): string {
  const local = localTime(new Date(at), timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return t("topic.time", {
    month: t(`month.short.${local.month}`),
    day: local.day,
    time: `${pad(local.hour)}:${pad(local.minute)}`,
  });
}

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

export function eventWords(topic: Pick<TopicPage, "event">, t: Translate): Translate {
  const state = topic.event?.state;
  const words: Partial<Record<StringKey, StringKey>> | null =
    state === "ebb" ? EBB : state === "closed" ? CLOSED : null;
  if (words === null) return t;
  const plain = t as (key: StringKey, ...values: unknown[]) => string;
  return ((key: StringKey, ...values: unknown[]) =>
    plain(words[key] ?? key, ...values)) as Translate;
}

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

export function topicHeader(
  topic: TopicPage,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
): TopicHeaderProps {
  const date = (at: string) => stampDate(at, lang, meta.timeZone);
  const notes = topicNotes(topic, date, lang, t);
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

export const BASED_ON_MAX = 20;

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
    return importedTopicPage(ctx, lookup.topic, meta, edition);
  }
  const { topic } = lookup;
  const t = eventWords(topic, translator(ctx.lang));
  const { slug } = topic;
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
  const { title: _headline, ...rest } = header;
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
    headers: { "cache-tag": topicTag(topic.id) },
  };
}
