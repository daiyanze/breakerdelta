/** @jsxImportSource preact */
/**
 * One report as a page to read (owner, 2026-12-20): the guide, the lead
 * wave, three highlights, the waves by section and the briefs; beside
 * them the past issues to pick from, and above them the issues before and
 * after (owner, 2026-12-21, "A + C"). Spec: `SPEC.md`; styles:
 * `ReportIssue.css`.
 */
import type { VNode } from "preact";
import { NewsImage, type NewsImageProps } from "../NewsImage/NewsImage.tsx";

export interface ReportItem {
  href: string;
  /** The wave's title, with its own language. */
  title: { text: string; lang: string };
  /** The wave's summary, with its own language; left out when it has none. */
  summary?: { text: string; lang: string };
  /** The tallest the wave stood in the period, a whole number. */
  height: number;
  /** Formed in the period: the number is red. */
  isNew: boolean;
  /** One line under it: "Formed this week. 6 independent sources, 31 echoes". */
  meta: string;
  /**
   * The wave's news image in its frame (ADR 0031), drawn by the lead and
   * the highlights; left out while the site shows no news images.
   */
  image?: NewsImageProps;
}

export interface ReportGuide {
  /** The block's name: "Guide". */
  label: string;
  /** The article's headline and paragraphs, in `lang`. */
  headline: string;
  paragraphs: readonly {
    text: string;
    /** The waves the paragraph is about: links under it; none draws no line. */
    refs: readonly { href: string; label: string; lang: string }[];
    /**
     * A picture beside the paragraph: the news image of a wave it cites,
     * chosen by the page; left out for none.
     */
    image?: NewsImageProps;
  }[];
  lang: string;
  /** What the links under a paragraph are, read out before them: "About". */
  refsLabel: string;
  /** Who wrote it and how it was checked, one line under it. */
  note: string;
}

export interface ReportSection {
  /** The anchor's id, unique on the page. */
  id: string;
  /** The section's name in the page's language. */
  name: string;
  /** "3 waves". */
  count: string;
  items: readonly ReportItem[];
}

/**
 * A new launch (新品, owner 2026-12-21): something new to try, first seen
 * in the period on a launch site. Not a wave, so no number: its source's
 * own title, linked to where it was seen.
 */
export interface ReportLaunch {
  /** Where it was seen: an address outside the site. */
  href: string;
  /** Its source's own title, with its language. */
  title: { text: string; lang: string };
  /** One line on what it is and how to try it, with its language; left out with none. */
  note?: { text: string; lang: string };
  /** One line under it: "Product Hunt. Seen Nov 19, 12:40". */
  meta: string;
  /** The wave it became, when it did: a link after the line. */
  wave?: { href: string; label: string };
}

export interface ReportIssueProps {
  /** The region's name, read out, not shown: "Daily report, Thu, Nov 19". */
  name: string;
  /** The guide article; left out when the report has none. */
  guide?: ReportGuide;
  /** The tallest wave: `label` is "Lead", `heightLabel` what the number is. */
  lead: ReportItem & { label: string; heightLabel: string };
  /** The next waves, at most three are drawn; left out with none. */
  highlights?: { title: string; items: readonly ReportItem[] };
  /** The index of the sections; `label` names the list. Left out with one section or none. */
  contents?: { title: string; label: string };
  sections: readonly ReportSection[];
  /**
   * The period's new launches, a section of their own before the waves'
   * sections; left out with none.
   */
  launches?: { id: string; name: string; count: string; items: readonly ReportLaunch[] };
  /** The waves after them, a title and a number each; left out with none. */
  briefs?: {
    id: string;
    title: string;
    note: string;
    items: readonly Pick<ReportItem, "href" | "title" | "height" | "isNew">[];
  };
  /**
   * The issues near this one to pick from, newest first, in groups (a
   * month of days, a year of months): a column beside the report on a
   * wide page, a list to open above it on a phone. Left out with none.
   */
  archive?: {
    /** The list's name: "Past issues". */
    title: string;
    /** What the phone's closed list reads: "Past issues · Thu, Nov 19". */
    toggle: string;
    groups: readonly {
      /** "November 2026". */
      label: string;
      /** "19 issues". */
      count: string;
      items: readonly ReportArchiveItem[];
    }[];
  };
  /** The issues just before and after this one; left out with neither. */
  pager?: {
    /** The bar's name, read out: "Other issues". */
    label: string;
    earlier?: { href: string; label: string };
    later?: { href: string; label: string };
  };
}

/** A past issue in the archive. */
export interface ReportArchiveItem {
  href: string;
  /** Its day or month as a number: "19". */
  number: string;
  /** Under the number: "Thu", "Wk 47". */
  note: string;
  /** Its lead wave's title; left out when that wave is gone. */
  title?: { text: string; lang: string };
  /** This report's own issue: marked, and named the current page. */
  current: boolean;
}

/** Highlights drawn. */
export const REPORT_HIGHLIGHTS = 3;

const number = (item: Pick<ReportItem, "height" | "isNew">, cls: string): VNode => (
  <span class={cls} {...(item.isNew ? { "data-new": "true" } : {})}>
    {Math.round(item.height)}
  </span>
);

const summary = (item: Pick<ReportItem, "summary">): VNode | null =>
  item.summary === undefined ? null : (
    <p class="ReportIssue-summary" lang={item.summary.lang}>
      {item.summary.text}
    </p>
  );

const item = (it: ReportItem): VNode => (
  <li class="ReportIssue-item" key={it.href}>
    {number(it, "ReportIssue-number")}
    <div class="ReportIssue-body">
      <h4 class="ReportIssue-item-title">
        <a class="ReportIssue-link" href={it.href} lang={it.title.lang}>
          {it.title.text}
        </a>
      </h4>
      {summary(it)}
      <p class="ReportIssue-meta">{it.meta}</p>
    </div>
  </li>
);

const launch = (it: ReportLaunch): VNode => (
  <li class="ReportIssue-item" key={it.href}>
    <div class="ReportIssue-body">
      <h4 class="ReportIssue-item-title">
        <a class="ReportIssue-link" href={it.href} lang={it.title.lang}>
          {it.title.text}
        </a>
      </h4>
      {it.note === undefined ? null : (
        <p class="ReportIssue-summary" lang={it.note.lang}>
          {it.note.text}
        </p>
      )}
      <p class="ReportIssue-meta">
        {it.meta}
        {it.wave === undefined ? null : (
          <>
            {" "}
            <a class="ReportIssue-cite" href={it.wave.href}>
              {it.wave.label}
            </a>
          </>
        )}
      </p>
    </div>
  </li>
);

/** A highlight: its image above, then the item. */
const highlight = (it: ReportItem): VNode => (
  <li class="ReportIssue-highlight" key={it.href}>
    {it.image === undefined ? null : <NewsImage {...it.image} />}
    <div class="ReportIssue-item">
      {number(it, "ReportIssue-number")}
      <div class="ReportIssue-body">
        <h4 class="ReportIssue-item-title">
          <a class="ReportIssue-link" href={it.href} lang={it.title.lang}>
            {it.title.text}
          </a>
        </h4>
        {summary(it)}
        <p class="ReportIssue-meta">{it.meta}</p>
      </div>
    </div>
  </li>
);

/** The archive's groups as a list: kept apart from where it is drawn. */
const shelf = (archive: NonNullable<ReportIssueProps["archive"]>): VNode => (
  <div class="ReportIssue-shelf-groups">
    {archive.groups.map((group) => (
      <div class="ReportIssue-shelf-group" key={group.label}>
        <h3 class="ReportIssue-shelf-month">
          <span>{group.label}</span>
          <span class="ReportIssue-shelf-count">{group.count}</span>
        </h3>
        <ul class="ReportIssue-shelf-list">
          {group.items.map((entry) => (
            <li key={entry.href}>
              <a
                class="ReportIssue-issue"
                href={entry.href}
                {...(entry.current ? { "aria-current": "page" } : {})}
              >
                <span class="ReportIssue-issue-day">
                  {entry.number}
                  <small class="ReportIssue-issue-note">{entry.note}</small>
                </span>
                <span
                  class="ReportIssue-issue-title"
                  {...(entry.title === undefined ? {} : { lang: entry.title.lang })}
                >
                  {entry.title?.text ?? ""}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </div>
);

/** The bar above the report: the issue before at the start, the one after at the end. */
const pagerBar = (pager: NonNullable<ReportIssueProps["pager"]>): VNode => (
  <nav class="ReportIssue-pager" aria-label={pager.label}>
    {pager.earlier === undefined ? null : (
      <a class="ReportIssue-step" href={pager.earlier.href} rel="prev">
        <span aria-hidden="true">‹</span> {pager.earlier.label}
      </a>
    )}
    {pager.later === undefined ? null : (
      <a class="ReportIssue-step" href={pager.later.href} rel="next" data-later="true">
        {pager.later.label} <span aria-hidden="true">›</span>
      </a>
    )}
  </nav>
);

export function ReportIssue(props: ReportIssueProps): VNode {
  const { archive, pager } = props;
  const hasArchive = archive !== undefined && archive.groups.length > 0;
  const hasPager = pager !== undefined && (pager.earlier ?? pager.later) !== undefined;
  const issue = issueBody(props, hasArchive ? archive : undefined, hasPager ? pager : undefined);
  if (!hasArchive) return issue;
  return (
    <div class="ReportIssue-desk">
      <nav class="ReportIssue-shelf" aria-label={archive.title}>
        <h2 class="ReportIssue-shelf-title">{archive.title}</h2>
        {shelf(archive)}
      </nav>
      {issue}
    </div>
  );
}

function issueBody(
  props: ReportIssueProps,
  archive: ReportIssueProps["archive"],
  pager: ReportIssueProps["pager"],
): VNode {
  const { guide, lead, highlights, contents, briefs } = props;
  const launches =
    props.launches === undefined || props.launches.items.length === 0 ? undefined : props.launches;
  const sections = props.sections;
  const index = [
    ...(launches === undefined
      ? []
      : [{ id: launches.id, name: launches.name, count: launches.count }]),
    ...sections.map((s) => ({ id: s.id, name: s.name, count: s.count })),
    ...(briefs === undefined ? [] : [{ id: briefs.id, name: briefs.title, count: briefs.note }]),
  ];
  return (
    <section class="ReportIssue" aria-label={props.name}>
      {archive === undefined ? null : (
        <details class="ReportIssue-drawer">
          <summary class="ReportIssue-toggle">{archive.toggle}</summary>
          {shelf(archive)}
        </details>
      )}
      {pager === undefined ? null : pagerBar(pager)}
      {guide === undefined ? null : (
        <article class="ReportIssue-guide">
          <p class="ReportIssue-kicker">
            <strong class="ReportIssue-flag" data-guide="true">
              {guide.label}
            </strong>
          </p>
          <h2 class="ReportIssue-guide-title" lang={guide.lang}>
            {guide.headline}
          </h2>
          <div class="ReportIssue-article">
            {guide.paragraphs.map((paragraph, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the paragraphs are an article's, in order, never reordered.
              <div
                class="ReportIssue-paragraph"
                key={i}
                {...(paragraph.image === undefined
                  ? {}
                  : { "data-image": i % 2 === 0 ? "end" : "start" })}
              >
                {paragraph.image === undefined ? null : (
                  <div class="ReportIssue-paragraph-image">
                    <NewsImage {...paragraph.image} />
                  </div>
                )}
                <div class="ReportIssue-paragraph-text">
                  <p lang={guide.lang}>{paragraph.text}</p>
                  {paragraph.refs.length === 0 ? null : (
                    <ul class="ReportIssue-cites" aria-label={guide.refsLabel}>
                      {paragraph.refs.map((ref) => (
                        <li key={ref.href}>
                          <a class="ReportIssue-cite" href={ref.href} lang={ref.lang}>
                            {ref.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>
          <p class="ReportIssue-guide-note">{guide.note}</p>
        </article>
      )}
      <article
        class="ReportIssue-lead"
        {...(lead.image === undefined ? {} : { "data-image": "true" })}
      >
        {lead.image === undefined ? null : (
          <div class="ReportIssue-lead-image">
            <NewsImage {...lead.image} />
          </div>
        )}
        <div class="ReportIssue-lead-words">
          <p class="ReportIssue-kicker">
            <strong class="ReportIssue-flag">{lead.label}</strong>
          </p>
          <h2 class="ReportIssue-lead-title">
            <a class="ReportIssue-link" href={lead.href} lang={lead.title.lang}>
              {lead.title.text}
            </a>
          </h2>
          {summary(lead)}
          <div class="ReportIssue-lead-foot">
            <p class="ReportIssue-meta">{lead.meta}</p>
            <p class="ReportIssue-height">
              <span class="ReportIssue-height-note">{lead.heightLabel}</span>
              {number(lead, "ReportIssue-height-number")}
            </p>
          </div>
        </div>
      </article>
      {highlights === undefined || highlights.items.length === 0 ? null : (
        <div class="ReportIssue-block">
          <h2 class="ReportIssue-heading">{highlights.title}</h2>
          <ul class="ReportIssue-highlights">
            {highlights.items.slice(0, REPORT_HIGHLIGHTS).map(highlight)}
          </ul>
        </div>
      )}
      {contents === undefined || index.length < 2 ? null : (
        <nav class="ReportIssue-block" aria-label={contents.label}>
          <h2 class="ReportIssue-heading">{contents.title}</h2>
          <ul class="ReportIssue-contents">
            {index.map((entry) => (
              <li key={entry.id}>
                <a class="ReportIssue-jump" href={`#${entry.id}`}>
                  <span class="ReportIssue-jump-name">{entry.name}</span>
                  <span class="ReportIssue-jump-count">{entry.count}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {sections.length === 0 && launches === undefined ? null : (
        <div class="ReportIssue-sections">
          {launches === undefined ? null : (
            <div class="ReportIssue-block" data-launches="true">
              <h3 class="ReportIssue-section" id={launches.id} tabIndex={-1}>
                <span class="ReportIssue-section-name">{launches.name}</span>
                <span class="ReportIssue-section-count">{launches.count}</span>
              </h3>
              <ul class="ReportIssue-items">{launches.items.map(launch)}</ul>
            </div>
          )}
          {sections.map((section) => (
            <div class="ReportIssue-block" key={section.id}>
              <h3 class="ReportIssue-section" id={section.id} tabIndex={-1}>
                <span class="ReportIssue-section-name">{section.name}</span>
                <span class="ReportIssue-section-count">{section.count}</span>
              </h3>
              <ul class="ReportIssue-items">{section.items.map(item)}</ul>
            </div>
          ))}
        </div>
      )}
      {briefs === undefined || briefs.items.length === 0 ? null : (
        <div class="ReportIssue-block">
          <h3 class="ReportIssue-section" id={briefs.id} tabIndex={-1}>
            <span class="ReportIssue-section-name">{briefs.title}</span>
            <span class="ReportIssue-section-count">{briefs.note}</span>
          </h3>
          <ol class="ReportIssue-briefs">
            {briefs.items.map((brief) => (
              <li key={brief.href}>
                <a class="ReportIssue-brief" href={brief.href}>
                  {number(brief, "ReportIssue-brief-number")}
                  <span class="ReportIssue-brief-title" lang={brief.title.lang}>
                    {brief.title.text}
                  </span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
