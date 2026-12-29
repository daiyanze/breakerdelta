/** @jsxImportSource dicranum */
/**
 * The subscription preferences page (#149, boards 39 and 40): where the
 * "Switch to weekly" and "Switch to daily" links in the emails, and the
 * confirmation page's button, land once the change is made. The site's
 * masthead and footer around a `SubscriptionPrefs` of `@bd/ui`, in the
 * page's language: a yellow notice that says what changed and when the
 * next email arrives, with undo, then the three editions, the emails'
 * language and a save button.
 *
 * A renderer only. The routes are `subscribe.ts` (#81): `WEEKLY_PATH`
 * (the emails' link and the confirmed page's button) and the two the
 * forms post to, `SUBSCRIPTION_PATH` and `SUBSCRIPTION_UNDO_PATH`. They
 * pass the token to the pipeline (the `Subscriptions` port), which makes
 * the change first and says what the page shows; "not at all" leads to the
 * unsubscribed page (`unsubscribedPage` in `confirm.tsx`) instead. Nothing
 * here reads a token or writes anything; both forms post the `token` they
 * are given back as a hidden field, and the save form posts the ticked
 * `reports` (`daily`, `weekly`, `monthly`; ADR 0040: any of them, none unsubscribes)
 * with `reports-form`, and `language`.
 *
 * No search engine indexes it: it sends an `x-robots-tag: noindex` header
 * of its own, and its head has the site's robots `noindex` (`siteHead`).
 * It is never cached, since it shows the reader's address.
 */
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

/** Where the page's save form posts the edition and the language (board 39). */
export const SUBSCRIPTION_PATH = "/subscription";
/** Where the notice's undo button posts. */
export const SUBSCRIPTION_UNDO_PATH = "/subscription/undo";

/** What the route passes once the pipeline has made the change the link asked for. */
export interface Preferences {
  /** The address the editions go to. */
  address: string;
  /** The first report the subscriber gets now, after the change. */
  edition: "daily" | "weekly";
  /** Every report they get now (ADR 0040). */
  reports: { daily: boolean; weekly: boolean; monthly: boolean };
  /** When the next one arrives: today, tomorrow, or on the weekly edition's day. */
  next: "today" | "tomorrow" | "weekday";
  /** The mail send time, in the site's time zone: "08:00". */
  time: string;
  /** The weekly edition's day, 0 Sunday to 6 Saturday. */
  weeklyDay: number;
  /** The emails' language now. */
  language: Language;
  /** What they follow for alerts (ADR 0041): category keys, and waves by id and slug. */
  follows: { categories: string[]; topics: { id: string; slug: string }[] };
  /** The categories one may follow (`topicCategories`). */
  categories: string[];
  /** What both forms post back as `token`. */
  token: string;
}

/** What the response carries besides its document. */
const HEADERS = { "x-robots-tag": "noindex", "cache-control": "private, no-store" } as const;

/** The preferences page after a change: board 39, and board 40 on a phone. */
export async function subscriptionPage(
  ctx: RouteContext,
  prefs: Preferences,
): Promise<{ document: JSX.Element; headers: Readonly<Record<string, string>> }> {
  const [meta, edition] = await Promise.all([ctx.queries.siteMeta(), ctx.queries.edition()]);
  const t = translator(ctx.lang);
  // The waves they follow (ADR 0041), named as the site names them now.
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
  // The site's own description: this page is one reader's, so its tags name no address or schedule.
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
              // Checkboxes (ADR 0040).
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
              // Each report a small drawn newspaper, as on the subscribe form.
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
              // The site's languages, and the reader's own if the site no longer has it.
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
