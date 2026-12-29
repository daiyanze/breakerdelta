/** @jsxImportSource dicranum */
import { type Language, SettingsSchema, type SiteMeta } from "@bd/contracts";
import { type TextBlock, type TextLine, TextPage, type TextSection } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import type { RouteContext } from "../routes.ts";
import { type Translate, translator } from "../strings/index.ts";
import { siteFooter } from "./footer.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { pageStrip } from "./strip.tsx";

export { PRIVACY_PATH, TERMS_PATH } from "./footer.tsx";

export const UPDATED = "2026-12-06";

const KEEP_DEFAULTS = {
  unsubscribedDeleteDays: SettingsSchema.shape.unsubscribedDeleteDays.parse(undefined),
  pendingDeleteHours: SettingsSchema.shape.pendingDeleteHours.parse(undefined),
  mailBouncesToStop: SettingsSchema.shape.mailBouncesToStop.parse(undefined),
  privacyEmail: "",
};

export function longDate(day: string, lang: Language): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: "long", timeZone: "UTC" }).format(
    Date.parse(`${day}T00:00:00Z`),
  );
}

function mailLine(text: string, email: string): TextLine {
  const at = text.indexOf(email);
  if (at < 0) return text;
  return [
    text.slice(0, at),
    { text: email, href: `mailto:${email}` },
    text.slice(at + email.length),
  ];
}

const lead = (bold: string, rest: string): TextLine => [{ text: bold, strong: true }, rest];

function section(id: string, heading: string, body: readonly TextBlock[]): TextSection {
  return { id, heading, body };
}

export function privacySections(
  t: Translate,
  host: string,
  analytics: SiteMeta["analytics"] = { googleAnalytics: null, umami: null, plausible: null },
  keep: Pick<
    SiteMeta,
    "unsubscribedDeleteDays" | "pendingDeleteHours" | "mailBouncesToStop" | "privacyEmail"
  > = KEEP_DEFAULTS,
  newsImages = false,
): TextSection[] {
  const ga = analytics.googleAnalytics !== null;
  const counters = ga || analytics.umami !== null || analytics.plausible !== null;
  return [
    section("keep", t("privacy.keep.heading"), [
      t("privacy.keep.text"),
      {
        list: [
          lead(t("privacy.keep.email.lead"), t("privacy.keep.email")),
          lead(
            t("privacy.keep.mail.lead"),
            t("privacy.keep.mail", { bounces: String(keep.mailBouncesToStop) }),
          ),
          lead(t("privacy.keep.theme.lead"), t("privacy.keep.theme")),
          ...(counters ? [lead(t("privacy.keep.counts.lead"), t("privacy.keep.counts"))] : []),
          lead(t("privacy.keep.logs.lead"), t("privacy.keep.logs")),
        ],
      },
    ]),
    section("not", t("privacy.not.heading"), [
      {
        list: [
          t("privacy.not.ads"),
          t(ga ? "privacy.not.cookiesUnlessAllowed" : "privacy.not.cookies"),
          t("privacy.not.sharing"),
          t("privacy.not.accounts"),
        ],
      },
    ]),
    section("cookies", t("privacy.cookies.heading"), [
      t(
        ga
          ? "privacy.cookies.ga"
          : counters
            ? "privacy.cookies.countersOnly"
            : "privacy.cookies.text",
      ),
    ]),
    section("time", t("privacy.time.heading"), [
      t("privacy.time.text", {
        days: String(keep.unsubscribedDeleteDays),
        hours: String(keep.pendingDeleteHours),
      }),
    ]),
    section("choices", t("privacy.choices.heading"), [
      keep.privacyEmail === ""
        ? t("privacy.choices.noEmail")
        : mailLine(t("privacy.choices.text", { email: keep.privacyEmail }), keep.privacyEmail),
    ]),
    section("others", t("privacy.others.heading"), [
      t("privacy.others.text"),
      ...(newsImages ? [t("privacy.others.images")] : []),
    ]),
    section("copies", t("privacy.copies.heading"), [t("privacy.copies.text", { host })]),
    section("changes", t("privacy.changes.heading"), [t("privacy.changes.text")]),
  ];
}

export function termsSections(
  t: Translate,
  correctionsEmail = "",
  newsImages = false,
): TextSection[] {
  return [
    section("what", t("terms.what.heading"), [t("terms.what.text")]),
    section("links", t("terms.links.heading"), [t("terms.links.text")]),
    ...(newsImages
      ? [
          section("images", t("terms.images.heading"), [
            correctionsEmail === ""
              ? t("terms.images.noEmail")
              : mailLine(t("terms.images.text", { email: correctionsEmail }), correctionsEmail),
          ]),
        ]
      : []),
    section("accuracy", t("terms.accuracy.heading"), [t("terms.accuracy.text")]),
    section("data", t("terms.data.heading"), [t("terms.data.text")]),
    section("corrections", t("terms.corrections.heading"), [
      correctionsEmail === ""
        ? t("terms.corrections.noEmail")
        : mailLine(t("terms.corrections.text", { email: correctionsEmail }), correctionsEmail),
    ]),
    section("changes", t("terms.changes.heading"), [t("terms.changes.text")]),
  ];
}

export function updatedDay(changedAt: string | null): string {
  const day = changedAt?.slice(0, 10) ?? "";
  return day > UPDATED ? day : UPDATED;
}

async function textPage(
  ctx: RouteContext,
  page: {
    name: string;
    title: string;
    summary: string;
    sections: readonly TextSection[];
    updated?: string;
  },
  meta: SiteMeta,
): Promise<{ document: JSX.Element }> {
  const updated = page.updated ?? UPDATED;
  const t = translator(ctx.lang);
  const edition = await ctx.queries.edition();
  const title = `${page.name} · ${meta.siteName}`;
  const languages = pageLanguages(ctx, meta, { title, description: page.summary });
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
          <TextPage
            title={page.title}
            summary={page.summary}
            updated={{
              label: t("text.updated"),
              date: updated,
              text: longDate(updated, ctx.lang),
            }}
            sections={page.sections}
          />
        </main>
        {siteFooter(ctx, meta, edition)}
      </Document>
    ),
  };
}

export async function privacyPage(ctx: RouteContext): Promise<{ document: JSX.Element }> {
  const t = translator(ctx.lang);
  const meta = await ctx.queries.siteMeta();
  return textPage(
    ctx,
    {
      name: t("privacy.name"),
      title: t("privacy.title"),
      summary: t(meta.analytics.googleAnalytics === null ? "privacy.summary" : "privacy.summaryGa"),
      sections: privacySections(t, ctx.url.host, meta.analytics, meta, meta.newsImages),
      updated: updatedDay(meta.privacyChangedAt),
    },
    meta,
  );
}

export async function termsPage(ctx: RouteContext): Promise<{ document: JSX.Element }> {
  const t = translator(ctx.lang);
  const meta = await ctx.queries.siteMeta();
  return textPage(
    ctx,
    {
      name: t("terms.name"),
      title: t("terms.title"),
      summary: t("terms.summary"),
      sections: termsSections(t, meta.correctionsEmail, meta.newsImages),
    },
    meta,
  );
}
