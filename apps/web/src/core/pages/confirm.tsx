/** @jsxImportSource dicranum */
import type { SiteMeta } from "@bd/contracts";
import type { SubscriberView } from "@bd/ports";
import { MailAnswer, type MailAnswerProps } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext } from "../routes.ts";
import { type Translate, translator } from "../strings/index.ts";
import { siteFooter } from "./footer.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { pageStrip } from "./strip.tsx";
import { SUBSCRIPTION_UNDO_PATH } from "./subscription.tsx";

export const CONFIRM_PATH = "/confirm";
export const CONFIRM_AGAIN_PATH = "/confirm/again";
export const WEEKLY_PATH = "/subscription/weekly";
export const DAILY_PATH = "/subscription/daily";
export const FOLLOW_PATH = "/subscription/follow";

export interface Follow {
  token: string;
  slug: string;
  title: string;
}

export interface Confirmed {
  address: string;
  first: { day: "today" | "tomorrow"; time: string };
  token?: string;
}

export interface Expired {
  token: string;
  address?: string;
}

export interface Sent {
  address?: string;
}

const HEADERS = { "x-robots-tag": "noindex", "cache-control": "private, no-store" } as const;

type Answer = (
  meta: SiteMeta,
  t: Translate,
) => { title: string; answer: Omit<MailAnswerProps, "home"> };

async function landing(
  ctx: RouteContext,
  build: Answer,
): Promise<{ document: JSX.Element; headers: Readonly<Record<string, string>> }> {
  const [meta, edition] = await Promise.all([ctx.queries.siteMeta(), ctx.queries.edition()]);
  const t = translator(ctx.lang);
  const { title, answer } = build(meta, t);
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
          <MailAnswer
            {...answer}
            home={{ href: pathIn("/", ctx.lang, meta), text: t("confirm.home") }}
          />
        </main>
        {siteFooter(ctx, meta, edition)}
      </Document>
    ),
    headers: HEADERS,
  };
}

export function confirmedPage(ctx: RouteContext, confirmed: Confirmed) {
  return landing(ctx, (meta, t) => ({
    title: t("confirm.done.title"),
    answer: {
      id: "confirmed",
      title: t("confirm.done.title"),
      heading: t(confirmed.first.day === "today" ? "confirm.done.today" : "confirm.done.tomorrow", {
        time: confirmed.first.time,
      }),
      lead: t("confirm.done.lead", { address: confirmed.address }),
      note: t("confirm.done.note"),
      actions:
        confirmed.token === undefined
          ? []
          : [
              {
                action: pathIn(WEEKLY_PATH, ctx.lang, meta),
                text: t("confirm.done.weekly"),
                fields: { token: confirmed.token },
              },
            ],
      mascot: { mascot: "breaker", pose: "front", label: t("confirm.done.art") },
    },
  }));
}

export function expiredPage(ctx: RouteContext, expired: Expired) {
  return landing(ctx, (meta, t) => ({
    title: t("confirm.expired.title"),
    answer: {
      id: "expired",
      title: t("confirm.expired.title"),
      heading: t("confirm.expired.heading", { hours: String(meta.pendingDeleteHours) }),
      lead: t("confirm.expired.lead", { hours: String(meta.pendingDeleteHours) }),
      note:
        expired.address === undefined
          ? t("confirm.expired.note.unknown")
          : t("confirm.expired.note", { address: expired.address }),
      actions: [
        {
          action: pathIn(CONFIRM_AGAIN_PATH, ctx.lang, meta),
          text: t("confirm.expired.again"),
          fields: { token: expired.token },
          solid: true,
        },
      ],
      mascot: { mascot: "breaker", pose: "post", label: t("confirm.expired.art") },
    },
  }));
}

export function sentPage(ctx: RouteContext, sent: Sent) {
  return landing(ctx, (meta, t) => ({
    title: t("confirm.sent.title"),
    answer: {
      id: "sent",
      title: t("confirm.sent.title"),
      heading: t("confirm.sent.heading"),
      lead:
        sent.address === undefined
          ? t("confirm.sent.lead.unknown", { hours: String(meta.pendingDeleteHours) })
          : t("confirm.sent.lead", {
              address: sent.address,
              hours: String(meta.pendingDeleteHours),
            }),
      note: t("confirm.sent.note"),
      mascot: { mascot: "breaker", pose: "letter", label: t("confirm.sent.art") },
    },
  }));
}

export function unsubscribedPage(ctx: RouteContext, subscriber: SubscriberView) {
  return landing(ctx, (meta, t) => {
    const fields = { token: subscriber.token };
    const daily = subscriber.edition === "daily";
    return {
      title: t("unsub.title"),
      answer: {
        id: "unsubscribed",
        title: t("unsub.title"),
        heading: t("unsub.heading"),
        lead: t("unsub.lead", { address: subscriber.address }),
        note: t(daily ? "unsub.note.daily" : "unsub.note.weekly", {
          day: t(`weekday.${subscriber.weeklyDay % 7}` as "weekday.1"),
        }),
        actions: [
          ...(daily
            ? [{ action: pathIn(WEEKLY_PATH, ctx.lang, meta), text: t("unsub.weekly"), fields }]
            : []),
          {
            action: pathIn(SUBSCRIPTION_UNDO_PATH, ctx.lang, meta),
            text: t(daily ? "unsub.undo.daily" : "unsub.undo.weekly"),
            fields,
          },
        ],
        mascot: { mascot: "breaker", pose: "flying" },
      },
    };
  });
}

export function noTokenPage(ctx: RouteContext) {
  return landing(ctx, (_meta, t) => ({
    title: t("unsub.none.title"),
    answer: {
      id: "no-token",
      title: t("unsub.none.title"),
      heading: t("unsub.none.heading"),
      lead: t("unsub.none.lead"),
      note: t("unsub.none.note"),
      mascot: { mascot: "breaker", pose: "letter", label: t("confirm.sent.art") },
    },
  }));
}

export function followPage(ctx: RouteContext, follow: Follow) {
  return landing(ctx, (meta, t) => ({
    title: t("follow.title"),
    answer: {
      id: "follow",
      title: t("follow.title"),
      heading: follow.title,
      lead: t("follow.lead"),
      note: t("follow.note"),
      actions: [
        {
          action: pathIn(FOLLOW_PATH, ctx.lang, meta),
          text: t("follow.button"),
          fields: { token: follow.token, topic: follow.slug },
          solid: true,
        },
      ],
      mascot: { mascot: "breaker", pose: "letter", label: t("confirm.sent.art") },
    },
  }));
}
