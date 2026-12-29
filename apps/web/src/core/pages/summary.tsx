/** @jsxImportSource dicranum */
import {
  type Language,
  type LocalizedText,
  type SiteMeta,
  type TopicPage,
  UNVERIFIED_WORDING,
} from "@bd/contracts";
import type { TopicNotice, TopicSummary } from "@bd/ui/patterns";
import { pathIn } from "../languages.ts";
import type { Translate } from "../strings/index.ts";
import { localTime } from "./strip.tsx";

export const WHO_DOES_WHAT = "/about";
export const WHO_SECTION = "#who";

type Published = Extract<TopicPage["summary"], { status: "published" }>;

export function inLanguage<T extends { lang: Language }>(
  texts: readonly T[],
  lang: Language,
  fallback: Language,
): T {
  const of = (l: Language) => texts.find((x) => x.lang === l);
  const found = of(lang) ?? of(fallback) ?? texts[0];
  if (found === undefined) throw new Error("a text in no language");
  return found;
}

export function at(instant: string, timeZone: string, t: Translate): string {
  const local = localTime(new Date(instant), timeZone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return t("summary.when", {
    month: t(`month.short.${local.month}`),
    day: local.day,
    time: `${pad(local.hour)}:${pad(local.minute)}`,
  });
}

export function named<T extends Pick<TopicPage, "summary" | "headlines" | "shortTitles">>(
  topic: T,
): T {
  return topic.summary.status === "published"
    ? topic
    : { ...topic, headlines: [], shortTitles: [] };
}

function cautions(summary: Published, lang: Language, t: Translate): TopicSummary["cautions"] {
  const { labels } = summary;
  return [
    ...(labels.includes("unverified")
      ? [
          {
            kind: "unverified" as const,
            name: UNVERIFIED_WORDING[lang].label,
            why: t(
              labels.includes("facts_not_found") ? "summary.factsNotFound" : "summary.unverified",
            ),
          },
        ]
      : []),
    ...(labels.includes("source_text_not_read")
      ? [{ kind: "unread" as const, name: t("summary.unread.label"), why: t("summary.unread") }]
      : []),
  ];
}

function versions(
  topic: Pick<TopicPage, "earlierVersions">,
  summary: Published,
  when: (instant: string) => string,
  pick: (texts: readonly LocalizedText[]) => LocalizedText,
  t: Translate,
): Pick<TopicSummary, "earlier"> {
  const { earlierVersions } = topic;
  if (earlierVersions.length === 0) return {};
  const line = (v: { version: number; publishedAt: string; reason: readonly LocalizedText[] }) => ({
    version: v.version,
    text: t("summary.earlier.version", { version: v.version, when: when(v.publishedAt) }),
    reason: pick(v.reason),
  });
  return {
    earlier: {
      name: t("summary.versions", { count: earlierVersions.length }),
      versions: [
        line(summary),
        ...earlierVersions.map((v) => ({
          ...line(v),
          ...(v.corrections === 0
            ? {}
            : {
                corrected:
                  v.corrections === 1
                    ? t("summary.corrected.one")
                    : t("summary.corrected.other", { count: v.corrections }),
              }),
        })),
      ],
    },
  };
}

export function topicSummary(
  topic: TopicPage,
  meta: SiteMeta,
  lang: Language,
  t: Translate,
): TopicSummary | TopicNotice {
  const { summary } = topic;
  const when = (instant: string) => at(instant, meta.timeZone, t);
  const pick = (texts: readonly LocalizedText[]) => inLanguage(texts, lang, meta.defaultLanguage);

  if (summary.status === "withdrawn") {
    return {
      kind: "withdrawn",
      lead: t("summary.withdrawn", { when: when(summary.withdrawnAt) }),
      text: pick(summary.reason),
    };
  }
  if (summary.status === "none") {
    if (summary.reason === "no_writer") {
      return {
        kind: "none",
        lead: t("summary.noWriter"),
        text: { lang, text: t("summary.noWriter.text") },
      };
    }
    const formed = when(topic.formedAt);
    const text =
      summary.expectedAt === null
        ? t("summary.none.formed", { when: formed })
        : Date.parse(summary.expectedAt) > Date.parse(meta.nextRunAt)
          ? t("summary.none.queued", { formed, when: when(summary.expectedAt) })
          : t("summary.none.next", { formed, when: when(summary.expectedAt) });
    return { kind: "none", lead: t("summary.none"), text: { lang, text } };
  }

  const body = inLanguage(summary.texts, lang, meta.defaultLanguage);
  const { version } = summary;
  const corrections = [...topic.corrections].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return {
    kind: "published",
    cautions: cautions(summary, lang, t),
    body: { lang: body.lang, text: body.body },
    corrections: corrections.map((c) => ({
      id: c.id,
      title: t("summary.correction", { when: when(c.at) }),
      text: pick(c.texts),
    })),
    by: {
      href: pathIn(WHO_DOES_WHAT, lang, meta) + WHO_SECTION,
      text: t("summary.by", { version, when: when(summary.publishedAt) }),
    },
    ...versions(topic, summary, when, pick, t),
  };
}
