/** @jsxImportSource dicranum */
import type { Language } from "@bd/contracts";
import { SubscriptionPrefs } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext } from "../routes.ts";
import { LANGUAGE_NAMES, translator } from "../strings/index.ts";
import { categoryName } from "./categories.ts";
import { siteFooter } from "./footer.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { pageStrip } from "./strip.tsx";

export const SUBSCRIPTION_PATH = "/subscription";
export const SUBSCRIPTION_UNDO_PATH = "/subscription/undo";

export interface Preferences {
  address: string;
  edition: "daily" | "weekly";
  reports: { daily: boolean; weekly: boolean; monthly: boolean };
  next: "today" | "tomorrow" | "weekday";
  time: string;
  weeklyDay: number;
  language: Language;
  follows: { categories: string[]; topics: { id: string; slug: string }[] };
  categories: string[];
  token: string;
}

const HEADERS = { "x-robots-tag": "noindex", "cache-control": "private, no-store" } as const;

export async function subscriptionPage(
  ctx: RouteContext,
  prefs: Preferences,
): Promise<{ document: JSX.Element; headers: Readonly<Record<string, string>> }> {
  const [meta, edition] = await Promise.all([ctx.queries.siteMeta(), ctx.queries.edition()]);
  const t = translator(ctx.lang);
  const followed = await Promise.all(
    prefs.follows.topics.map(async (f) => {
      const found = await ctx.queries.topic(f.slug).catch(() => null);
      const title =
        found?.kind === "topic"
          ? (found.topic.headlines.find((h) => h.lang === ctx.lang)?.text ??
            found.topic.sourceHeadline.text)
          : f.slug;
      return { value: f.id, title, href: pathIn(`/topic/${f.slug}`, ctx.lang, meta) };
    }),
  );
  const fields = { token: prefs.token };
  const time = { time: prefs.time };
  const paper = (kind: "daily" | "weekly" | "monthly") => ({
    name: t(`reports.name.${kind}`),
    when: t(`reports.when.${kind}`),
  });
  const day = t(`weekday.${prefs.weeklyDay % 7}` as "weekday.1");
  const title = t("prefs.title");
  const languages = pageLanguages(ctx, meta, {
    title: `${title} · ${meta.siteName}`,
    description: t("meta.front"),
    index: false,
  });
  return {
    document: (
      <Document
        sheet
        lang={ctx.lang}
        skip={t("skip.main")}
        title={`${title} · ${meta.siteName}`}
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
          <SubscriptionPrefs
            id="prefs"
            title={title}
            notice={{
              text: t("prefs.notice", {
                changed: t(
                  prefs.reports.daily && prefs.reports.weekly
                    ? "prefs.changed.both"
                    : prefs.edition === "daily"
                      ? "prefs.changed.daily"
                      : "prefs.changed.weekly",
                ),
                next: t(`prefs.next.${prefs.next}`, { ...time, day }),
              }),
              undo: {
                action: pathIn(SUBSCRIPTION_UNDO_PATH, ctx.lang, meta),
                text: t("prefs.undo"),
                fields,
              },
            }}
            heading={t("prefs.heading")}
            note={t("prefs.for", { address: prefs.address })}
            form={{ action: pathIn(SUBSCRIPTION_PATH, ctx.lang, meta), fields }}
            editions={{
              legend: t("prefs.reports"),
              options: [
                {
                  value: "daily",
                  title: t("prefs.daily"),
                  text: t("prefs.daily.text", time),
                  paper: paper("daily"),
                },
                {
                  value: "weekly",
                  title: t("prefs.weekly", { day }),
                  text: t("prefs.weekly.text", time),
                  paper: paper("weekly"),
                },
                {
                  value: "monthly",
                  title: t("prefs.monthly"),
                  text: t("prefs.monthly.text", time),
                  paper: paper("monthly"),
                },
              ],
              chosen: (["daily", "weekly", "monthly"] as const).filter((r) => prefs.reports[r]),
              hint: t("prefs.reports.hint"),
              stamp: t("footer.stamp"),
            }}
            alerts={{
              legend: t("prefs.alerts"),
              hint: t("prefs.alerts.hint"),
              categories: prefs.categories.map((key) => ({
                value: key,
                title: categoryName(key, t),
              })),
              chosen: prefs.follows.categories,
              topicsLegend: t("prefs.alerts.waves"),
              topics: followed,
              noTopics: t("prefs.alerts.none"),
            }}
            language={{
              label: t("prefs.language"),
              options: (Object.keys(LANGUAGE_NAMES) as Language[])
                .filter((l) => meta.languages.includes(l) || l === prefs.language)
                .map((l) => ({ value: l, text: LANGUAGE_NAMES[l], lang: l })),
              chosen: prefs.language,
            }}
            save={t("prefs.save")}
            footnote={t("prefs.footnote")}
            mascot={{ mascot: "breaker", pose: "standing" }}
          />
        </main>
        {siteFooter(ctx, meta, edition)}
      </Document>
    ),
    headers: HEADERS,
  };
}
