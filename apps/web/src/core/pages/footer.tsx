/** @jsxImportSource dicranum */
import { type SiteMeta, UPSTREAM_REPOSITORY } from "@bd/contracts";
import {
  CHOICE_HREF,
  Colophon,
  Footer,
  type SubscribeAnswer,
  type SubscribeFormProps,
} from "@bd/ui/patterns";
import type { JSX } from "dicranum/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext } from "../routes.ts";
import { translator } from "../strings/index.ts";
import { type Beats, footerBeats } from "./beats.ts";
import { categoryName, NAMES, sectionPath } from "./categories.ts";
import { SECTIONS } from "./masthead.tsx";
import { REPORTS_PATH } from "./reports-path.ts";
import { datelineOf } from "./strip.tsx";

const BRAND = "Breaker Delta";

export const REPOSITORY = UPSTREAM_REPOSITORY;

export const PRIVACY_PATH = "/privacy";
export const TERMS_PATH = "/terms";

export interface FooterAnswer {
  answer: SubscribeAnswer;
  value: string;
  reports?: readonly string[];
}

export function answered<F extends Pick<SubscribeFormProps, "reports">>(
  form: F,
  answer: FooterAnswer | undefined,
): F & Partial<Pick<SubscribeFormProps, "answer" | "value">> {
  if (answer === undefined) return form;
  const { reports, ...rest } = answer;
  return {
    ...form,
    ...rest,
    ...(form.reports === undefined || reports === undefined
      ? {}
      : { reports: { ...form.reports, chosen: reports } }),
  };
}

export const SUBSCRIBE_ANCHOR = "subscribe";

function yearIn(timeZone: string): string {
  return new Intl.DateTimeFormat("en", { timeZone, year: "numeric" }).format(Date.now());
}

export function subscribeForm(
  lang: RouteContext["lang"],
  meta: Pick<SiteMeta, "languages" | "defaultLanguage" | "mail">,
): Omit<SubscribeFormProps, "id"> | undefined {
  if (!meta.mail.enabled) return undefined;
  const t = translator(lang);
  return {
    action: pathIn("/subscribe", lang, meta),
    label: t("footer.subscribe"),
    placeholder: t("footer.email"),
    button: t("footer.submit"),
    sending: t("footer.sending"),
    invalid: t("footer.invalid"),
    reports: {
      legend: t("footer.reports"),
      options: (["daily", "weekly", "monthly"] as const).map((kind) => ({
        value: kind,
        label: t(`reports.name.${kind}`),
        note: t(`reports.when.${kind}`),
      })),
      stamp: t("footer.stamp"),
    },
    since: String(Date.now()),
    trap: t("footer.trap"),
    privacy: {
      href: pathIn(PRIVACY_PATH, lang, meta),
      text: t("footer.privacy.link"),
    },
  };
}

export function siteFooter(
  ctx: Pick<RouteContext, "lang"> & { answer?: FooterAnswer; url?: URL },
  meta: Pick<SiteMeta, "languages" | "defaultLanguage" | "mail" | "analytics" | "timeZone"> &
    Partial<Beats> &
    Partial<Pick<SiteMeta, "docsUrl" | "sourceRepository" | "socialX">>,
  edition: Parameters<typeof datelineOf>[2] = null,
): JSX.Element {
  const t = translator(ctx.lang);
  const beats = footerBeats(ctx.lang, meta, ctx.url?.origin);
  const at = (path: string) => pathIn(path, ctx.lang, meta);
  const about = (section: string) => `${at("/about")}#${section}`;
  const form = subscribeForm(ctx.lang, meta);
  const line = datelineOf(ctx.lang, meta, edition);
  const pages = [
    ...SECTIONS.slice(0, 1).map((s) => ({ href: at(s.path), label: t(s.label) })),
    ...Object.keys(NAMES).map((key) => ({
      href: at(sectionPath(key)),
      label: categoryName(key, t),
    })),
    ...SECTIONS.slice(1).map((s) => ({ href: at(s.path), label: t(s.label) })),
  ];
  return (
    <>
      <Colophon
        brand={{ name: BRAND, line: t("masthead.tagline") }}
        index={{
          title: t("colophon.index"),
          pages: pages.map((p, i) => ({ ...p, page: t("colophon.page", { n: i + 1 }) })),
        }}
        {...(line === undefined
          ? {}
          : {
              edition: {
                title: line.date,
                lines: [line.edition, line.note].filter((l) => l !== ""),
              },
            })}
      />
      <Footer
        {...(form === undefined
          ? {}
          : {
              anchor: SUBSCRIBE_ANCHOR,
              subscribe: answered(form, ctx.answer),
            })}
        navLabel={t("footer.nav")}
        brand={{ name: BRAND, line: t("masthead.tagline") }}
        columns={[
          {
            title: t("footer.col.read"),
            links: [
              { href: at("/"), label: t("nav.front") },
              { href: at(REPORTS_PATH), label: t("nav.reports") },
              { href: at("/data"), label: t("nav.data") },
            ],
          },
          {
            title: t("footer.col.subscribe"),
            links: [
              ...(form === undefined
                ? []
                : [{ href: `#${SUBSCRIBE_ANCHOR}`, label: t("footer.mail") }]),
              { href: at("/feed.xml"), label: t("footer.feed") },
            ],
          },
          {
            title: t("footer.col.data"),
            links: [
              { href: about("open"), label: t("footer.api") },
              { href: about("own"), label: t("footer.own") },
              ...(meta.docsUrl === undefined || meta.docsUrl === ""
                ? []
                : [{ href: meta.docsUrl, label: t("footer.docs") }]),
              ...(meta.sourceRepository === ""
                ? []
                : [{ href: meta.sourceRepository ?? REPOSITORY, label: t("footer.github") }]),
            ],
          },
          {
            title: t("footer.col.about"),
            links: [
              { href: at("/about"), label: t("footer.about") },
              { href: about("height"), label: t("footer.scoring") },
              { href: at(PRIVACY_PATH), label: t("footer.privacy") },
              { href: at(TERMS_PATH), label: t("footer.terms") },
            ],
          },
          {
            title: t("footer.col.follow"),
            links:
              meta.socialX === undefined || meta.socialX === ""
                ? []
                : [{ href: meta.socialX, label: t("footer.x") }],
          },
        ]}
        art={t("footer.art")}
        notes={[t("footer.copyright", { year: yearIn(meta.timeZone) }), t("footer.open")]}
        {...(meta.analytics.googleAnalytics === null
          ? {}
          : { barLinks: [{ href: CHOICE_HREF, label: t("consent.link.ask") }] })}
        {...(beats === undefined ? {} : { beats })}
      />
    </>
  );
}
