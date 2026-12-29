/** @jsxImportSource dicranum */
/**
 * A section's page (`/section/<key>`; owner, 2026-12-27: a page for each
 * category): the latest edition's waves of one category (`RankRow.category`,
 * #655), set as a newspaper page by the algorithm the front page uses
 * (`sheet-page.tsx`), with no subscribe module. A category with no wave in
 * the edition says so; a key no wave has and the settings' defaults do not
 * name is a 404.
 */
import type { RankRow } from "@bd/contracts";
import { EmptyState } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext, RouteResult } from "../routes.ts";
import { translator } from "../strings/index.ts";
import { categoryName, NAMES, sectionPath } from "./categories.ts";
import { siteFooter } from "./footer.tsx";
import { noEdition } from "./front.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { sheet } from "./sheet-page.tsx";
import { pageStrip } from "./strip.tsx";

export const SECTION_PATTERN = sectionPath(":key");

export async function sectionPage(ctx: RouteContext): Promise<RouteResult> {
  const key = ctx.params.key ?? "";
  const [edition, meta] = await Promise.all([ctx.queries.edition(), ctx.queries.siteMeta()]);
  const rows = edition?.ranking.filter((row) => row.category === key) ?? [];
  if (!(key in NAMES) && rows.length === 0) return new Response("not found", { status: 404 });
  const t = translator(ctx.lang);
  const name = categoryName(key, t);
  const title = `${t("section.title", { name })} · ${meta.siteName}`;
  const languages = pageLanguages(ctx, meta, {
    title,
    description: t("meta.section", { site: meta.siteName, name }),
    node: { "@type": "CollectionPage" },
  });
  const href = (row: RankRow) => pathIn(`/topic/${row.slug}`, ctx.lang, meta);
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
          current: `section-${key}`,
          name: meta.siteName,
          strip: pageStrip(ctx, meta, edition, languages.menu),
        })}
        <main class="page" id={MAIN_ID} tabindex={-1}>
          {edition === null ? (
            noEdition(meta, ctx.lang, t)
          ) : (
            <>
              {(await sheet(rows, {
                queries: ctx.queries,
                name,
                heading: {
                  // Its page in the paper: the front page is the first (`footer.tsx`'s index).
                  // An owner's own section is not in the index, and has no number.
                  page:
                    key in NAMES
                      ? t("colophon.page", { n: Object.keys(NAMES).indexOf(key) + 2 })
                      : "",
                  title: name,
                  note: t(rows.length === 1 ? "strip.count.one" : "strip.count.other", {
                    count: rows.length,
                  }),
                },
                edition,
                meta,
                lang: ctx.lang,
                t,
                href,
                subscribe: false,
              })) ?? (
                <>
                  <h1 class="type-section">{name}</h1>
                  <EmptyState
                    title={name}
                    text={t("section.empty", { label: edition.label })}
                    action={{ href: pathIn("/", ctx.lang, meta), label: t("section.front") }}
                  />
                </>
              )}
            </>
          )}
        </main>
        {siteFooter(ctx, meta, edition)}
      </Document>
    ),
  };
}
