/** @jsxImportSource dicranum */
import type { Edition, SiteMeta } from "@bd/contracts";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { Child, JSX } from "dicranum/jsx-runtime";
import type { RouteContext } from "../routes.ts";
import { translator } from "../strings/index.ts";
import { siteFooter } from "./footer.tsx";
import type { pageLanguages } from "./head.tsx";
import { type MastheadOptions, pageMasthead } from "./masthead.tsx";
import { pageStrip } from "./strip.tsx";

export interface SitePageProps {
  ctx: RouteContext;
  meta: SiteMeta;
  edition: Edition | null;
  title: string;
  languages: ReturnType<typeof pageLanguages>;
  current?: MastheadOptions["current"];
  heading?: boolean;
  beside?: Parameters<typeof pageStrip>[4];
  footer?: Parameters<typeof siteFooter>[0];
  children: Child;
}

export function SitePage(p: SitePageProps): JSX.Element {
  const { ctx, meta, edition, languages } = p;
  return (
    <Document
      sheet
      lang={ctx.lang}
      skip={translator(ctx.lang)("skip.main")}
      title={p.title}
      head={languages.head}
      data={languages.data}
    >
      {pageMasthead({
        lang: ctx.lang,
        site: meta,
        here: ctx.url.origin,
        current: p.current ?? null,
        name: meta.siteName,
        ...(p.heading ? { heading: true } : {}),
        strip: pageStrip(ctx, meta, edition, languages.menu, p.beside),
      })}
      <main class="page" id={MAIN_ID} tabindex={-1}>
        {p.children}
      </main>
      {siteFooter(p.footer ?? ctx, meta, edition)}
    </Document>
  );
}
