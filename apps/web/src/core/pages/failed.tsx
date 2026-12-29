/** @jsxImportSource dicranum */
import type { Edition, Language, SiteMeta } from "@bd/contracts";
import { EmptyState, LandingNotFound } from "@bd/ui/patterns";
import { ThemeSwitch } from "@bd/ui/primitives";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { RouteResult } from "../routes.ts";
import { translator } from "../strings/index.ts";
import { siteFooter } from "./footer.tsx";
import { pageLanguages, siteHead } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { SEARCH_PATH } from "./search.tsx";
import { pageStrip } from "./strip.tsx";

const NAME = "Breaker Delta";

export interface FailedContext {
  url: URL;
  lang: Language;
  meta: SiteMeta | null;
}

function page(
  ctx: FailedContext,
  title: string,
  content: JSX.Element,
  edition: Edition | null | undefined,
): JSX.Element {
  const { meta } = ctx;
  const t = translator(ctx.lang);
  const name = meta?.siteName ?? NAME;
  const languages =
    meta === null
      ? { head: siteHead(), menu: null }
      : pageLanguages(ctx, meta, {
          title: `${title} · ${name}`,
          description: t("meta.front"),
          index: false,
        });
  const tools = (
    <>
      {languages.menu}
      <ThemeSwitch toDark={t("theme.toDark")} toLight={t("theme.toLight")} />
    </>
  );
  return (
    <Document
      sheet
      lang={ctx.lang}
      skip={t("skip.main")}
      title={`${title} · ${name}`}
      head={languages.head}
      {...("data" in languages ? { data: languages.data } : {})}
    >
      {pageMasthead({
        lang: ctx.lang,
        ...(meta === null ? {} : { site: meta }),
        here: ctx.url.origin,
        current: null,
        name,
        ...(meta === null || edition === undefined
          ? { tools }
          : { strip: pageStrip(ctx, meta, edition, languages.menu) }),
      })}
      <main class="page" id={MAIN_ID} tabindex={-1}>
        {content}
      </main>
      {meta === null ? null : siteFooter(ctx, meta, edition)}
    </Document>
  );
}

const path = (ctx: FailedContext, p: string) =>
  ctx.meta === null ? p : pathIn(p, ctx.lang, ctx.meta);

export function notFoundPage(ctx: FailedContext, edition?: Edition | null): RouteResult {
  const t = translator(ctx.lang);
  const content = (
    <LandingNotFound
      title={t("notFound.title")}
      text={t("notFound.text")}
      home={{ href: path(ctx, "/"), text: t("notFound.home") }}
      beat={{
        href: path(ctx, SEARCH_PATH),
        text: t("notFound.search", { name: ctx.meta?.siteName ?? NAME }),
      }}
      art={t("notFound.art")}
    />
  );
  return { document: page(ctx, t("notFound.page"), content, edition), status: 404 };
}

export function retryHref(url: URL): string {
  return `/${url.pathname.replace(/^\/+/, "")}${url.search}`;
}

export function failedPage(ctx: FailedContext): RouteResult {
  const t = translator(ctx.lang);
  const content = (
    <EmptyState
      title={t("failed.title")}
      text={t("failed.text")}
      action={{ href: retryHref(ctx.url), label: t("failed.retry") }}
    />
  );
  return {
    document: page(ctx, t("failed.page"), content, undefined),
    status: 503,
    headers: { "cache-control": "no-store" },
  };
}

export function tooManySearchesPage(ctx: FailedContext, retryAfter: string): RouteResult {
  const t = translator(ctx.lang);
  const content = (
    <EmptyState
      title={t("busy.title")}
      text={retryAfter === "1" ? t("busy.text.one") : t("busy.text.other", { seconds: retryAfter })}
      action={{ href: retryHref(ctx.url), label: t("failed.retry") }}
    />
  );
  return {
    document: page(ctx, t("busy.page"), content, undefined),
    status: 429,
    headers: { "cache-control": "no-store", "retry-after": retryAfter },
  };
}
