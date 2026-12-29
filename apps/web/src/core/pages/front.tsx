/** @jsxImportSource dicranum */
import type { Language, RankRow, SiteMeta } from "@bd/contracts";
import { Band, EmptyState } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import { Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext, RouteResult } from "../routes.ts";
import { type Translate, translator } from "../strings/index.ts";
import { stampDate } from "./dates.ts";
import { siteFooter } from "./footer.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { editionDay, editionPath, neighbours } from "./newsstand.tsx";
import { sheet } from "./sheet-page.tsx";
import { clockOf, localTime, pageStrip } from "./strip.tsx";

export function headline(row: Pick<RankRow, "headlines" | "sourceHeadline">, lang: Language) {
  return row.headlines.find((h) => h.lang === lang) ?? row.sourceHeadline;
}

const fixtureNote = (t: Translate) => (
  <p>
    <small>{t("fixture.note")}</small>
  </p>
);

export function shortTitle(row: RankRow, lang: Language) {
  return row.shortTitles.find((h) => h.lang === lang) ?? headline(row, lang);
}

export function dayIn(instant: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(instant));
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

const clock = (instant: string, meta: Pick<SiteMeta, "timeZone">) =>
  clockOf(localTime(new Date(instant), meta.timeZone));

export function noEdition(meta: SiteMeta, lang: Language, t: Translate): JSX.Element {
  if (meta.lastRunAt === null) {
    return (
      <EmptyState
        title={t("empty.title")}
        text={t("empty.first", { time: clock(meta.nextRunAt, meta) })}
        action={{ href: `${pathIn("/data", lang, meta)}#sources`, label: t("empty.sources") }}
        sunrise={t("empty.sunrise")}
      />
    );
  }
  return (
    <EmptyState
      title={t("stopped.title")}
      text={t("stopped.text", {
        date: stampDate(meta.lastRunAt, lang, meta.timeZone),
        time: clock(meta.lastRunAt, meta),
      })}
      action={{ href: `${pathIn("/data", lang, meta)}#sources`, label: t("empty.sources") }}
    />
  );
}

function noWriterBand(meta: SiteMeta, t: Translate): JSX.Element | null {
  if (meta.summariesEnabled) return null;
  return (
    <Band id="no-writer" name={t("noWriter.name")}>
      <p>{t("noWriter.text")}</p>
    </Band>
  );
}

export async function frontPage(ctx: RouteContext): Promise<RouteResult> {
  const { slot } = ctx.params;
  const [edition, meta] = await Promise.all([
    ctx.queries.edition(slot === undefined ? undefined : { slot }),
    ctx.queries.siteMeta(),
  ]);
  if (slot !== undefined && edition === null) return new Response("not found", { status: 404 });
  const t = translator(ctx.lang);
  const day = edition === null ? "" : editionDay(edition.startsAt, meta.timeZone, t);
  const title =
    slot === undefined || edition === null
      ? meta.siteName
      : `${t("newsstand.page", { label: edition.label, day })} · ${meta.siteName}`;
  const languages = pageLanguages(ctx, meta, {
    title,
    description:
      slot === undefined || edition === null
        ? t("meta.front")
        : t("meta.edition", { site: meta.siteName, label: edition.label, day }),
    ...(slot === undefined ? {} : { node: { "@type": "CollectionPage" } }),
  });
  const href = (row: RankRow) => pathIn(`/topic/${row.slug}`, ctx.lang, meta);
  const near =
    edition === null
      ? {}
      : await neighbours(ctx.queries, edition.slot, dayIn(edition.startsAt, meta.timeZone)).catch(
          () => ({}) as Awaited<ReturnType<typeof neighbours>>,
        );
  const editionHref = (run: { slot: string }) =>
    pathIn(run.slot === meta.lastSlot ? "/" : editionPath(run.slot), ctx.lang, meta);
  const beside =
    edition === null
      ? undefined
      : {
          ...(near.previous === undefined ? {} : { previous: editionHref(near.previous) }),
          ...(near.next === undefined ? {} : { next: editionHref(near.next) }),
          editions: (near.day ?? []).map((run) => ({
            label: run.label,
            href: editionHref(run),
            ...(run.slot === edition.slot ? { current: true } : {}),
          })),
        };
  const tiles =
    edition === null
      ? null
      : await sheet(edition.ranking, {
          queries: ctx.queries,
          name: t("front.name"),
          edition,
          meta,
          lang: ctx.lang,
          t,
          href,
          subscribe: true,
          ...(ctx.answer === undefined ? {} : { answer: ctx.answer }),
        });
  const { answer: _shown, ...resting } = ctx;
  const footerCtx = tiles !== null && meta.mail.enabled ? resting : ctx;
  const bands =
    edition === null ? (
      <>
        {noEdition(meta, ctx.lang, t)}
        {meta.lastRunAt === null ? noWriterBand(meta, t) : null}
      </>
    ) : (
      <>
        {edition.ranking.length === 0 ? (
          <EmptyState
            title={t("empty.title")}
            text={t("empty.none", { label: edition.label, time: clock(meta.nextRunAt, meta) })}
          />
        ) : (
          <>
            {tiles}
            {edition.slot === meta.lastSlot ? null : (
              <p>
                <Button size="small" href={pathIn("/", ctx.lang, meta)}>
                  {t("newsstand.back")}
                </Button>
              </p>
            )}
            {ctx.fixtures ? fixtureNote(t) : null}
          </>
        )}
        {noWriterBand(meta, t)}
      </>
    );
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
          current: "front",
          name: meta.siteName,
          heading: true,
          strip: pageStrip(ctx, meta, edition, languages.menu, beside),
        })}
        <main class="page" id={MAIN_ID} tabindex={-1}>
          {bands}
        </main>
        {siteFooter(footerCtx, meta, edition)}
      </Document>
    ),
  };
}
