/** @jsxImportSource dicranum */
/**
 * The page of a topic imported from Breaker Delta before 1.0 (ADR 0029,
 * decision 8), at its own `/topic/<slug>`: a heading with the line that says
 * it was imported and never measured, its old text with the earlier ones,
 * and the clippings its links still lead to. No height, rank, source count,
 * life strip or call: nothing on it was measured by the current rules.
 * Set as a story of the newspaper (owner's prototype, 2026-12-29): the
 * story page's sheet (`StorySheet`) with the note in a box under the
 * headline, the old text with its first letter large (`TopicHeader`), the
 * old editions it appeared in as the rail, and the pages its text linked
 * to by day.
 */
import type { Edition, ImportedTopicPage, Language, SiteMeta } from "@bd/contracts";
import {
  StorySheet,
  TopicHeader,
  type TopicHeaderProps,
  type WhatHappenedProps,
} from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import { topicTag } from "../cache.ts";
import { pathIn } from "../languages.ts";
import type { RouteContext, RouteResult } from "../routes.ts";
import { type Translate, translator } from "../strings/index.ts";
import { ARCHIVE_PATH, archiveDayPath } from "./archive-path.ts";
import { stampDate } from "./dates.ts";
import { siteFooter } from "./footer.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { linkedPages } from "./story.ts";
import { pageStrip } from "./strip.tsx";
import { at, inLanguage, WHO_DOES_WHAT, WHO_SECTION } from "./summary.tsx";

/** The line under the heading: imported, when it appeared, and why it has no measure. */
export function importedLede(
  topic: Pick<ImportedTopicPage, "appearances" | "firstSeenAt" | "lastSeenAt">,
  lang: Language,
  timeZone: string,
  t: Translate,
): string {
  const date = (instant: string) => stampDate(instant, lang, timeZone);
  const count = topic.appearances.length;
  const first = date(topic.firstSeenAt);
  const last = date(topic.lastSeenAt);
  if (count === 1) return t("imported.lede.one", { first });
  // Two editions of one day (morning and evening) name the day once.
  return first === last
    ? t("imported.lede.day", { count, first })
    : t("imported.lede", { count, first, last });
}

/** "What happened" for an imported topic: its latest old text, with no label or correction. */
export function importedSummary(
  topic: ImportedTopicPage,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
): WhatHappenedProps {
  const { summary } = topic;
  const body = inLanguage(summary.texts, lang, meta.defaultLanguage);
  const when = (instant: string) => at(instant, meta.timeZone, t);
  const reason = (version: number) => ({
    lang,
    text: t(version === 1 ? "imported.reason.first" : "imported.reason.later"),
  });
  return {
    id: "summary",
    name: t("summary.name"),
    summary: {
      kind: "published",
      labels: [],
      corrections: [],
      body: { lang: body.lang, text: body.body },
      version: t(summary.version === 1 ? "summary.version.first" : "summary.version.later", {
        version: summary.version,
        when: when(summary.publishedAt),
      }),
      reason: reason(summary.version),
      model: {
        text: t("imported.model"),
        link: {
          href: pathIn(WHO_DOES_WHAT, lang, meta) + WHO_SECTION,
          text: t("summary.model.link"),
        },
      },
      ...(topic.earlierVersions.length === 0
        ? {}
        : {
            earlier: {
              name: t("summary.earlier", { count: topic.earlierVersions.length }),
              versions: topic.earlierVersions.map((v) => ({
                version: v.version,
                text: t("summary.earlier.version", {
                  version: v.version,
                  when: when(v.publishedAt),
                }),
                reason: reason(v.version),
              })),
            },
          }),
    },
  };
}

/** The old text as the story's body: `importedSummary`'s parts in the sheet's own shape. */
export function importedStory(
  topic: ImportedTopicPage,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
): TopicHeaderProps {
  const { summary } = importedSummary(topic, meta, lang, t);
  if (summary.kind !== "published") throw new Error("an imported topic has a text");
  const path = pathIn(`/topic/${topic.slug}`, lang, meta);
  return {
    id: "story",
    summary: {
      kind: "published",
      cautions: [],
      body: summary.body,
      corrections: [],
      by: {
        text: `${summary.version} ${summary.model.text}`,
        href: summary.model.link.href,
      },
      ...(summary.earlier === undefined ? {} : { earlier: summary.earlier }),
    },
    copy: {
      path,
      label: t("topic.copy"),
      copied: t("topic.copied"),
      failed: t("topic.notCopied"),
    },
    json: { href: `/api/v1/topics/${topic.slug}`, label: t("topic.json") },
  };
}

export async function importedTopicPage(
  ctx: RouteContext,
  topic: ImportedTopicPage,
  meta: SiteMeta,
  edition: Edition | null,
): Promise<RouteResult> {
  const t = translator(ctx.lang);
  const heading = inLanguage(topic.headlines, ctx.lang, meta.defaultLanguage);
  const title = `${heading.text} · ${meta.siteName}`;
  const languages = pageLanguages(ctx, meta, {
    title,
    description: t("imported.meta", { headline: heading.text }),
    type: "article",
    node: {
      "@type": "NewsArticle",
      headline: heading.text,
      datePublished: topic.firstSeenAt,
      dateModified: topic.lastSeenAt,
      publisher: { "@type": "Organization", name: meta.siteName },
    },
  });
  const linked = topic.clippings.length;
  const reports =
    linked === 0
      ? undefined
      : linkedPages(
          topic.clippings,
          t(linked === 1 ? "imported.clippings.one" : "imported.clippings", { count: linked }),
          meta.timeZone,
          t,
        );
  // The archive's day of each appearance (ADR 0029, item 9), once each, with its first version.
  const days = new Map<string, number>();
  for (const a of topic.appearances) {
    const day = a.at.slice(0, 10);
    days.set(day, Math.min(days.get(day) ?? a.version, a.version));
  }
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
            id="story"
            kicker={{ text: t("archive.title"), href: pathIn(ARCHIVE_PATH, ctx.lang, meta) }}
            back={{ text: t("story.back"), href: pathIn("/", ctx.lang, meta) }}
            title={heading}
            byline=""
            note={importedLede(topic, ctx.lang, meta.timeZone, t)}
            factsName={t("imported.editions")}
            facts={[...days].map(([day, version]) => ({
              label: stampDate(`${day}T12:00:00Z`, ctx.lang, "UTC"),
              value: t(version === 1 ? "archive.tag.first" : "archive.tag.again"),
              href: pathIn(archiveDayPath(day), ctx.lang, meta),
            }))}
            {...(reports === undefined ? {} : { reports })}
          >
            <TopicHeader {...importedStory(topic, meta, ctx.lang, t)} />
          </StorySheet>
        </main>
        {siteFooter(ctx, meta, edition)}
      </Document>
    ),
    headers: { "cache-tag": topicTag(topic.id) },
  };
}
