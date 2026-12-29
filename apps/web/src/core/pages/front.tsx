/** @jsxImportSource dicranum */
/**
 * The front page. Every piece of text is a plain string; the renderer
 * escapes it. Interface text comes from the string tables in the page's
 * language (#107). The header is the masthead with the edition in its row
 * (`strip.tsx`).
 *
 * The front page (`/`) is a newspaper page (owner, 2026-12-27 and 28): the
 * edition's waves set in bands of modules with the subscribe form among
 * them, then the briefs (`sheet-page.tsx`). News only: the report's guide,
 * the week's tallest and each section's top stood here until then, and
 * the early signals and the new launches until 2026-12-29 (the owner's
 * prototype has none); the sections have pages of their own
 * (`section.tsx`).
 *
 * The same page at `/edition/<slot>` shows that run's edition in the same
 * layout (owner, 2026-12-19); the nameplate's dateline names it and steps
 * to the editions beside it (`neighbours`). A slot
 * with no edition is a 404. The newsstand is off every page for now (owner, 2026-12-19).
 *
 * With nothing to show (#137, boards 17 to 19), the page says so with the
 * `EmptyState`: before the first scan (with the sunrise of boards 17 and
 * 18), when the site has stopped, and in place of the tiles for an
 * edition with no wave.
 */
import type { Edition, Language, RankRow, SiteMeta } from "@bd/contracts";
import { Band, EmptyState } from "@bd/ui/patterns";
import { Button } from "@bd/ui/primitives";
import { Document, MAIN_ID } from "@bd/ui/runtime";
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

/** The model headline in `lang` when there is one, else the source's own headline. */
export function headline(row: Pick<RankRow, "headlines" | "sourceHeadline">, lang: Language) {
  return row.headlines.find((h) => h.lang === lang) ?? row.sourceHeadline;
}

const fixtureNote = (t: Translate) => (
  <p>
    <small>{t("fixture.note")}</small>
  </p>
);

/** The short title in `lang` when there is one, else the headline (`headline`). */
export function shortTitle(row: RankRow, lang: Language) {
  return row.shortTitles.find((h) => h.lang === lang) ?? headline(row, lang);
}

/** The calendar day of `instant` in `timeZone`, as "2026-11-19". */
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

/** An instant's local clock time in the site's time zone: "15:00". */
const clock = (instant: string, meta: Pick<SiteMeta, "timeZone">) =>
  clockOf(localTime(new Date(instant), meta.timeZone));

/**
 * The front page without an edition (#137, boards 17 and 18): before the
 * first scan, what is missing, when the first scan runs (`nextRunAt`) and
 * the sources to look at meanwhile; after a run, the site has stopped for
 * longer than it keeps editions (#330), so it says when the last scan was
 * (`lastRunAt`) and points to the sources. Never a
 * first scan to come once one has run.
 */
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

/**
 * "No summaries" (#90): when this site writes no summaries (no model
 * outside settings, and the last summarize step had no model, or before
 * any, no summarize chain), the front page says so, so a reader does not
 * wait for summaries that will not come. Null when summaries are written.
 */
function noWriterBand(meta: SiteMeta, t: Translate): JSX.Element | null {
  if (meta.summariesEnabled) return null;
  return (
    <Band id="no-writer" name={t("noWriter.name")}>
      <p>{t("noWriter.text")}</p>
    </Band>
  );
}

/** The front page of the run in the path, or of the latest one. */
export async function frontPage(ctx: RouteContext): Promise<RouteResult> {
  const { slot } = ctx.params;
  // Together: each statement is a round trip to D1 on Cloudflare (#514).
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
  // The editions beside this one, for the dateline; the latest is the front page itself.
  const near =
    edition === null
      ? {}
      : // A list that cannot be read costs the page its two steps, not the page (#138).
        await neighbours(ctx.queries, edition.slot, dayIn(edition.startsAt, meta.timeZone)).catch(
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
  // The sheet's module shows the subscribe form's answer when it is on the page; the footer's form then rests.
  const { answer: _shown, ...resting } = ctx;
  const footerCtx = tiles !== null && meta.mail.enabled ? resting : ctx;
  const bands =
    edition === null ? (
      <>
        {noEdition(meta, ctx.lang, t)}
        {/* Before the first scan, as board 17's "A model to write summaries"; not on a stopped site. */}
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
            {/* An earlier edition's page: the way back to the latest. */}
            {edition.slot === meta.lastSlot ? null : (
              <p>
                <Button variant="secondary" href={pathIn("/", ctx.lang, meta)}>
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
