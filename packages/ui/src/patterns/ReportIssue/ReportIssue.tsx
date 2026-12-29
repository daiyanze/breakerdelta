/** @jsxImportSource dicranum */
/**
 * One report as a page to read (owner, 2026-12-22, the redesign;
 * `design/system/components/ReportIssue`): the article, each paragraph with
 * the waves it is about beside it, then the period's other waves and its new
 * launches. At the start of a wide page, the three kinds of report and the
 * past issues to pick from; on a phone the kinds, and the issues in a list to
 * open. The page fills it from the guide a model wrote, or, with none, from
 * the tallest waves' own summaries. Not an island. Styles: `ReportIssue.css`.
 */
import type { JSX } from "dicranum/jsx-runtime";
import { AreaChart } from "../WavePeek/AreaChart.tsx";
import { type AreaBox, area } from "../WavePeek/area.ts";

/** A text with its own language. */
export interface ReportText {
  text: string;
  lang: string;
}

/** A wave: its number, its title, and its last day as a small area chart. */
export interface ReportWaveRow {
  href: string;
  title: ReportText;
  /** The tallest it stood in the period. */
  height: number;
  /** Its heights over the last day, oldest first; left out for no chart. */
  trend?: readonly number[];
}

export interface ReportPart {
  /** The paragraph; left out for a wave with no summary. */
  text?: ReportText;
  /** The waves it is about. */
  waves: readonly ReportWaveRow[];
}

/** A publisher's image (ADR 0031): hotlinked, shown whole, credited under it. */
export interface ReportImage {
  src: string;
  width: number | null;
  height: number | null;
  credit: { text: string; href: string };
}

/**
 * A new launch (新品, owner 2026-12-21): something new to try, first seen
 * in the period on a launch site. Not a wave, so no number: its source's
 * own title, linked to where it was seen.
 */
export interface ReportLaunch {
  /** Where it was seen: an address outside the site. */
  href: string;
  title: ReportText;
  /** One line on what it is and how to try it; left out with none. */
  note?: ReportText;
  /** One line under it: "Product Hunt. Seen Nov 19, 12:40". */
  meta: string;
  /** The wave it became, when it did: a link after the line. */
  wave?: { href: string; label: string };
}

/** A past issue in the archive. */
export interface ReportArchiveItem {
  href: string;
  /** Its period: "Thu, Nov 19". */
  period: string;
  /** Its lead wave's title; left out when that wave is gone. */
  title?: ReportText;
  /** This report's own issue: marked, and named the current page. */
  current: boolean;
}

export interface ReportIssueProps {
  /** The id of the headline, which names the article. */
  id: string;
  /** Daily, weekly, monthly; `label` names the navigation. */
  kinds: { label: string; items: readonly { href: string; label: string; current: boolean }[] };
  /**
   * The issues near this one, newest first: a column on a wide page, a list
   * to open on a phone, whose closed line is `toggle`. Left out with none.
   */
  archive?: { title: string; toggle: string; items: readonly ReportArchiveItem[] };
  /** The period: "Thu, Nov 19". */
  period: string;
  title: ReportText;
  /** Beside the first paragraph; left out, there is no picture. */
  image?: ReportImage;
  /** The article; the first paragraph is set larger. */
  parts: readonly ReportPart[];
  /** What a paragraph's list of waves is, read out: "About". */
  wavesLabel: string;
  /** Heights in a whole day's trend, as on the front page. */
  points: number;
  /** Who wrote it, one line; left out when nothing in it was written. */
  note?: string;
  /** The period's waves the article is not about, tallest first; left out with none. */
  others?: { title: string; waves: readonly ReportWaveRow[]; all: string; fewer: string };
  /** The period's new launches; left out with none. */
  launches?: { id: string; name: string; items: readonly ReportLaunch[] };
  /** The issues just before and after this one; left out with neither. */
  pager?: {
    label: string;
    earlier?: { href: string; label: string };
    later?: { href: string; label: string };
  };
  /**
   * The page's head as a newspaper page's (owner's prototype, 2026-12-28):
   * a way back to the back issues, the kind's name as the page's first
   * heading, and the period. With it the article's title is a second
   * heading, and the article and the rail stand in two columns.
   */
  heading?: { back: { href: string; label: string }; title: string; note: string };
  /** One sentence of the period's figures, under the head. */
  lede?: string;
  /** The period's tallest waves, ranked, each with one sentence and its figures. */
  top?: { title: string; rows: readonly ReportTopRow[] };
  /** How many of the period's waves each category has, the most first. */
  categories?: { title: string; rows: readonly { name: string; count: number }[] };
  /** The waves that formed in the period. */
  fresh?: { title: string; rows: readonly ReportWaveRow[] };
}

export interface ReportTopRow {
  href: string;
  title: ReportText;
  /** One sentence of its summary, where it has one. */
  summary?: ReportText;
  /** "Agents, height 173, 9 sources". */
  meta: string;
  /** "New": it formed in the period. */
  tag?: string;
}

/** Other waves shown before the button that opens the rest. */
export const REPORT_OTHERS = 20;

const BOX: AreaBox = { width: 78, height: 26 };

/** One wave: the whole row is the link. */
const waveRow = (wave: ReportWaveRow, max: number, points: number): JSX.Element => {
  const drawn = area(wave.trend ?? [], { max, points, box: BOX });
  return (
    <li>
      <a class="ReportIssue-wave" href={wave.href}>
        <span class="ReportIssue-number">{Math.round(wave.height)}</span>
        <span class="ReportIssue-wave-title" lang={wave.title.lang}>
          {wave.title.text}
        </span>
        {drawn === null ? null : (
          <span class="ReportIssue-area">
            <AreaChart drawn={drawn} />
          </span>
        )}
      </a>
    </li>
  );
};

/** Whole in its frame, loaded from the publisher with no referrer (ADR 0031). */
const picture = (image: ReportImage): JSX.Element => (
  <figure class="ReportIssue-picture">
    <div class="ReportIssue-frame">
      <img
        class="ReportIssue-image"
        src={image.src}
        alt=""
        {...(image.width === null ? {} : { width: image.width })}
        {...(image.height === null ? {} : { height: image.height })}
        loading="eager"
        decoding="async"
        referrerpolicy="no-referrer"
      />
    </div>
    <figcaption>
      <a class="ReportIssue-credit" href={image.credit.href}>
        {image.credit.text}
      </a>
    </figcaption>
  </figure>
);

const launch = (it: ReportLaunch): JSX.Element => (
  <li class="ReportIssue-launch">
    <h3 class="ReportIssue-launch-title">
      <a class="ReportIssue-link" href={it.href} lang={it.title.lang}>
        {it.title.text}
      </a>
    </h3>
    {it.note === undefined ? null : <p lang={it.note.lang}>{it.note.text}</p>}
    <p class="ReportIssue-meta">
      {it.meta}
      {it.wave === undefined ? null : (
        <>
          {" "}
          <a class="ReportIssue-became" href={it.wave.href}>
            {it.wave.label}
          </a>
        </>
      )}
    </p>
  </li>
);

const issues = (items: readonly ReportArchiveItem[]): JSX.Element => (
  <ul class="ReportIssue-issues">
    {items.map((entry) => (
      <li>
        <a
          class="ReportIssue-issue"
          href={entry.href}
          {...(entry.current ? { "aria-current": "page" } : {})}
        >
          <strong>{entry.period}</strong>
          {entry.title === undefined ? null : (
            <span class="ReportIssue-issue-title" lang={entry.title.lang}>
              {entry.title.text}
            </span>
          )}
        </a>
      </li>
    ))}
  </ul>
);

export function ReportIssue(props: ReportIssueProps): JSX.Element {
  const { kinds, archive, image, parts, points, others, launches, pager } = props;
  const listed = parts.flatMap((p) => p.waves);
  const max = Math.max(0, ...listed.flatMap((w) => w.trend ?? []));
  const past = archive === undefined || archive.items.length === 0 ? undefined : archive;
  const { heading, top, categories, fresh } = props;
  const most = Math.max(1, ...(categories?.rows.map((r) => r.count) ?? []));
  const rail =
    categories === undefined && fresh === undefined ? null : (
      <aside class="ReportIssue-rail">
        {categories === undefined || categories.rows.length === 0 ? null : (
          <section class="ReportIssue-box">
            <h2 class="ReportIssue-box-name">{categories.title}</h2>
            <ul class="ReportIssue-bars">
              {categories.rows.map((r) => (
                <li class="ReportIssue-bar-row">
                  <span class="ReportIssue-bar-name">{r.name}</span>
                  <svg
                    class="ReportIssue-bar"
                    viewBox="0 0 100 4"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <rect width={Math.max(1, Math.round((r.count / most) * 100))} height={4} />
                  </svg>
                  <span class="ReportIssue-bar-figure">{r.count}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {fresh === undefined || fresh.rows.length === 0 ? null : (
          <section class="ReportIssue-box">
            <h2 class="ReportIssue-box-name">{fresh.title}</h2>
            <ul class="ReportIssue-fresh">
              {fresh.rows.map((w) => (
                <li>
                  <a class="ReportIssue-fresh-link" href={w.href}>
                    <span lang={w.title.lang}>{w.title.text}</span>
                    <span class="ReportIssue-fresh-figure">{Math.round(w.height)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    );
  return (
    <div class="ReportIssue" data-sheet={heading === undefined ? undefined : ""}>
      {heading === undefined ? null : (
        <header class="ReportIssue-head">
          <a class="ReportIssue-back" href={heading.back.href}>
            {heading.back.label}
          </a>
          <h1 class="ReportIssue-head-title">{heading.title}</h1>
          <span class="ReportIssue-head-note">{heading.note}</span>
        </header>
      )}
      {props.lede === undefined ? null : <p class="ReportIssue-lede">{props.lede}</p>}
      <div class="ReportIssue-side">
        <nav class="ReportIssue-kinds" aria-label={kinds.label}>
          {kinds.items.map((kind) => (
            <a
              class="ReportIssue-kind"
              href={kind.href}
              {...(kind.current ? { "aria-current": "page" } : {})}
            >
              {kind.label}
            </a>
          ))}
        </nav>
        {past === undefined ? null : (
          <>
            <nav class="ReportIssue-shelf" aria-label={past.title}>
              {issues(past.items)}
            </nav>
            <details class="ReportIssue-drawer">
              <summary class="ReportIssue-toggle">{past.toggle}</summary>
              {issues(past.items)}
            </details>
          </>
        )}
      </div>
      <article class="ReportIssue-body" aria-labelledby={props.id}>
        {heading === undefined ? (
          <>
            <p class="ReportIssue-period">{props.period}</p>
            <h1 class="ReportIssue-title" id={props.id} lang={props.title.lang}>
              {props.title.text}
            </h1>
          </>
        ) : (
          <h2 class="ReportIssue-title" id={props.id} lang={props.title.lang}>
            {props.title.text}
          </h2>
        )}
        {parts.map((part, i) => {
          const shown = i === 0 ? image : undefined;
          const waves =
            part.waves.length === 0 ? null : (
              <ul class="ReportIssue-waves" aria-label={props.wavesLabel}>
                {part.waves.map((w) => waveRow(w, max, points))}
              </ul>
            );
          return (
            <div class="ReportIssue-part">
              <div class="ReportIssue-words">
                {part.text === undefined ? null : (
                  <p class="ReportIssue-text" lang={part.text.lang}>
                    {part.text.text}
                  </p>
                )}
                {shown === undefined ? null : waves}
              </div>
              {shown === undefined ? waves : picture(shown)}
            </div>
          );
        })}
        {props.note === undefined ? null : <p class="ReportIssue-note">{props.note}</p>}
        {top === undefined || top.rows.length === 0 ? null : (
          <section class="ReportIssue-block">
            <h2 class="ReportIssue-heading">{top.title}</h2>
            <ol class="ReportIssue-top">
              {top.rows.map((r, i) => (
                <li class="ReportIssue-top-row">
                  <span class="ReportIssue-rank" data-first={i === 0 ? "" : undefined}>
                    {i + 1}
                  </span>
                  <div class="ReportIssue-top-text">
                    <h3 class="ReportIssue-top-title">
                      <a class="ReportIssue-link" href={r.href} lang={r.title.lang}>
                        {r.title.text}
                      </a>
                    </h3>
                    {r.summary === undefined ? null : (
                      <p class="ReportIssue-top-summary" lang={r.summary.lang}>
                        {r.summary.text}
                      </p>
                    )}
                    <p class="ReportIssue-meta">
                      {r.meta}
                      {r.tag === undefined ? null : (
                        <>
                          {" "}
                          <span class="ReportIssue-tag">{r.tag}</span>
                        </>
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}
        {others === undefined || others.waves.length === 0 ? null : (
          <section class="ReportIssue-block">
            <h2 class="ReportIssue-heading">{others.title}</h2>
            <ul class="ReportIssue-others">
              {others.waves.slice(0, REPORT_OTHERS).map((w) => waveRow(w, max, points))}
            </ul>
            {others.waves.length <= REPORT_OTHERS ? null : (
              <details class="ReportIssue-rest">
                <summary class="ReportIssue-all">
                  <span class="ReportIssue-more">{others.all}</span>
                  <span class="ReportIssue-fewer">{others.fewer}</span>
                </summary>
                <ul class="ReportIssue-others">
                  {others.waves.slice(REPORT_OTHERS).map((w) => waveRow(w, max, points))}
                </ul>
              </details>
            )}
          </section>
        )}
        {launches === undefined || launches.items.length === 0 ? null : (
          <section class="ReportIssue-block">
            <h2 class="ReportIssue-heading" id={launches.id} tabindex={-1}>
              {launches.name}
            </h2>
            <ul class="ReportIssue-launches">{launches.items.map(launch)}</ul>
          </section>
        )}
        {pager === undefined || (pager.earlier ?? pager.later) === undefined ? null : (
          <nav class="ReportIssue-pager" aria-label={pager.label}>
            {pager.earlier === undefined ? null : (
              <a class="ReportIssue-step" href={pager.earlier.href} rel="prev">
                {pager.earlier.label}
              </a>
            )}
            {pager.later === undefined ? null : (
              <a class="ReportIssue-step" href={pager.later.href} rel="next" data-later="true">
                {pager.later.label}
              </a>
            )}
          </nav>
        )}
      </article>
      {rail}
    </div>
  );
}
