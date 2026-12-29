/** @jsxImportSource dicranum */
/**
 * A newspaper page of stories (owner, 2026-12-27 and 28; SPEC.md): bands
 * of modules on a six-column sheet, set by the page's layout plan
 * (`apps/web/src/core/pages/sheet.ts`). A module is two, three or four
 * columns wide and holds one story, and under it the shorter ones the plan
 * put there; one module of a page may be the subscribe form. After the
 * bands come the briefs: an index by section, a number, a title and one
 * sentence each. Thin lines stand between the modules (the owner's choice
 * for the newspaper pages). Server-rendered; only the form is an island.
 * Styles: `FrontSheet.css`.
 */
import type { JSX } from "dicranum/jsx-runtime";
import { SubscribeForm, type SubscribeFormProps } from "../SubscribeForm/SubscribeForm.tsx";
import { AreaChart } from "../WavePeek/AreaChart.tsx";
import { type AreaBox, area } from "../WavePeek/area.ts";
import WavePeek, { type WavePeekProps } from "../WavePeek/WavePeek.island.tsx";

/** A wave's news image (ADR 0031): the publisher's, hotlinked, shown whole. */
export interface FrontSheetImage {
  src: string;
  width: number | null;
  height: number | null;
  /** Finished text, "Image: example.com", and the echo it came from. */
  credit: { text: string; href: string };
}

export interface FrontSheetStory {
  href: string;
  /** The headline, in its own language. */
  title: { text: string; lang: string };
  /**
   * The summary's first sentence: the deck under the headline of a lead or
   * a wide story that has more text, and the text's first words elsewhere.
   * Left out for a wave with no summary.
   */
  deck?: { text: string; lang: string };
  /** The text after it, a paragraph each. */
  text?: { paragraphs: readonly string[]; lang: string };
  /** Its heights over the last day, oldest first: the small area chart. */
  trend: readonly number[];
  /** Where its echoes are read when its chart is opened, and the chart's name. */
  peek?: Pick<WavePeekProps, "api" | "label">;
  /** One short line: "6 sources, 31 echoes". */
  meta: string;
  /** "New", for a wave formed on the edition's day. */
  fresh?: string;
  image?: FrontSheetImage;
  /**
   * What the others wrote (owner's prototype, 2026-12-28): one headline a
   * publisher, in its own words, under the story's text, and the link to
   * all of them on the story's page.
   */
  wire?: {
    /** "From the sources". */
    title: string;
    items: readonly { source: string; title: { text: string; lang: string }; href?: string }[];
    /** "All 38 reports". */
    all: string;
  };
}

export interface FrontSheetCell {
  /** Columns of the six. */
  span: 2 | 3 | 4;
  /** `columns: 2` sets a long text in two columns of its own (a module of three or four columns). */
  stories: readonly { story: FrontSheetStory; role: "lead" | "main" | "sub"; columns?: 1 | 2 }[];
  /** The subscribe module is this cell. */
  subscribe?: boolean;
}

export interface FrontSheetBriefs {
  /** "Briefs". */
  title: string;
  /** "31 more, by section; the number is the wave height". */
  note: string;
  groups: readonly {
    /** The section's name, and "7 stories". */
    name: string;
    count: string;
    rows: readonly {
      href: string;
      title: { text: string; lang: string };
      height: number;
      /** One sentence, where the wave has a summary. */
      summary?: { text: string; lang: string };
    }[];
  }[];
}

export interface FrontSheetProps {
  /** The page's name, "Front page"; read out, not shown. */
  name: string;
  /**
   * A section's page opens with its head (owner's prototype, 2026-12-28):
   * its page number, its name as the page's heading, and its count.
   */
  heading?: { page: string; title: string; note: string };
  /**
   * The first story's headline across the whole sheet (a wave far taller
   * than the next). Its cell then sets the text without the headline.
   */
  banner?: boolean;
  bands: readonly (readonly FrontSheetCell[])[];
  /** Heights in a whole day's trend: a chart with fewer is a younger wave's, and shorter. */
  points: number;
  /** What every chart that opens shares (owner, 2026-12-22); left out, the charts only show. */
  peek?: Pick<WavePeekProps, "until" | "more" | "lang" | "timeZone">;
  /** The subscribe module's form; with `art`, Breaker carries a letter over it. Left out when the site sends no email. */
  subscribe?: SubscribeFormProps;
  briefs?: FrontSheetBriefs;
}

const CHART: AreaBox = { width: 84, height: 22 };

type Charts = Pick<FrontSheetProps, "points" | "peek">;

function byline(story: FrontSheetStory, max: number, { points, peek }: Charts): JSX.Element {
  const drawn = area(story.trend, { max, points, box: CHART });
  return (
    // Not a <p>: the chart's island holds a <div>, which would end it.
    <div class="FrontSheet-by">
      {drawn === null ? null : peek === undefined || story.peek === undefined ? (
        <AreaChart drawn={drawn} />
      ) : (
        <WavePeek drawn={drawn} heights={story.trend} {...peek} {...story.peek} />
      )}
      <span>{story.meta}</span>
      {story.fresh === undefined ? null : <span class="FrontSheet-fresh">{story.fresh}</span>}
    </div>
  );
}

function head(story: FrontSheetStory, max: number, charts: Charts, deck: boolean): JSX.Element {
  return (
    <>
      <h2 class="FrontSheet-title" lang={story.title.lang}>
        <a class="FrontSheet-link" href={story.href}>
          {story.title.text}
        </a>
      </h2>
      {deck && story.deck !== undefined ? (
        <p class="FrontSheet-deck" lang={story.deck.lang}>
          {story.deck.text}
        </p>
      ) : null}
      {byline(story, max, charts)}
    </>
  );
}

/** The image whole in its frame, nothing over it, and its credit under it (ADR 0031, section 4). */
function figure(image: FrontSheetImage, eager: boolean): JSX.Element {
  return (
    <figure class="FrontSheet-figure">
      <div class="FrontSheet-frame">
        <img
          class="FrontSheet-image"
          src={image.src}
          alt=""
          {...(image.width === null ? {} : { width: image.width })}
          {...(image.height === null ? {} : { height: image.height })}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          referrerpolicy="no-referrer"
        />
      </div>
      <figcaption class="FrontSheet-credit">
        <a class="FrontSheet-credit-link" href={image.credit.href}>
          {image.credit.text}
        </a>
      </figcaption>
    </figure>
  );
}

export function FrontSheet(props: FrontSheetProps): JSX.Element | null {
  const all = props.bands.flatMap((band) => band.flatMap((cell) => cell.stories));
  const first = all[0];
  if (first === undefined) return null;
  const max = Math.max(...all.flatMap(({ story }) => story.trend), 1);
  const banner = props.banner === true;
  const article = (
    story: FrontSheetStory,
    role: "lead" | "main" | "sub",
    span: number,
    columns: 1 | 2,
  ): JSX.Element => {
    const bannered = banner && story === first.story;
    const wide = role !== "sub" && span >= 3;
    const picture = role === "sub" || story.image === undefined ? null : story.image;
    const more = story.text?.paragraphs ?? [];
    const decked = (bannered || role === "lead" || wide) && more.length > 0;
    const paragraphs = decked || story.deck === undefined ? more : [story.deck.text, ...more];
    const lang = story.text?.lang ?? story.deck?.lang;
    const wire = story.wire;
    return (
      <article class="FrontSheet-story" data-role={role}>
        {bannered ? null : head(story, max, props, decked)}
        <div
          class="FrontSheet-body"
          {...(picture === null ? {} : { "data-picture": "" })}
          {...(columns === 2 ? { "data-columns": "" } : {})}
        >
          {picture === null ? null : figure(picture, role === "lead")}
          {paragraphs.length === 0 && wire === undefined ? null : (
            <div class="FrontSheet-text" lang={lang}>
              {paragraphs.map((p) => (
                <p>{p}</p>
              ))}
              {wire === undefined ? null : (
                <div class="FrontSheet-wire">
                  <h3 class="FrontSheet-wire-title">{wire.title}</h3>
                  <ul class="FrontSheet-wire-list">
                    {wire.items.map((item) => (
                      <li class="FrontSheet-wire-item" lang={item.title.lang}>
                        <b class="FrontSheet-wire-source">{item.source}</b>
                        {item.href === undefined ? (
                          item.title.text
                        ) : (
                          <a class="FrontSheet-wire-link" href={item.href}>
                            {item.title.text}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                  <a class="FrontSheet-wire-all" href={story.href}>
                    {wire.all}
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      </article>
    );
  };
  return (
    <section class="FrontSheet" aria-label={props.name}>
      {props.heading === undefined ? null : (
        <header class="FrontSheet-head">
          <span class="FrontSheet-head-note">{props.heading.page}</span>
          <h1 class="FrontSheet-head-title">{props.heading.title}</h1>
          <span class="FrontSheet-head-note">{props.heading.note}</span>
        </header>
      )}
      {banner ? (
        <div class="FrontSheet-banner">
          {head(first.story, max, props, (first.story.text?.paragraphs.length ?? 0) > 0)}
        </div>
      ) : null}
      {props.bands.map((band) => (
        <div class="FrontSheet-band">
          {band.map((cell) => (
            <div class="FrontSheet-cell" data-span={cell.span}>
              {cell.subscribe === true ? (
                props.subscribe === undefined ? null : (
                  <div class="FrontSheet-subscribe">
                    <SubscribeForm {...props.subscribe} />
                  </div>
                )
              ) : (
                cell.stories.map(({ story, role, columns }) =>
                  article(story, role, cell.span, columns ?? 1),
                )
              )}
            </div>
          ))}
        </div>
      ))}
      {props.briefs === undefined || props.briefs.groups.length === 0 ? null : (
        <div class="FrontSheet-briefs">
          <div class="FrontSheet-briefs-head">
            <h2 class="FrontSheet-briefs-title">{props.briefs.title}</h2>
            <span class="FrontSheet-briefs-note">{props.briefs.note}</span>
          </div>
          <div class="FrontSheet-index">
            {props.briefs.groups.map((group) => (
              <section class="FrontSheet-group">
                <h3 class="FrontSheet-group-name">
                  {group.name}
                  <span class="FrontSheet-group-count">{group.count}</span>
                </h3>
                <ol class="FrontSheet-rows">
                  {group.rows.map((row) => (
                    <li class="FrontSheet-row">
                      <span class="FrontSheet-number">{row.height}</span>
                      <div>
                        <a class="FrontSheet-row-link" href={row.href} lang={row.title.lang}>
                          {row.title.text}
                        </a>
                        {row.summary === undefined ? null : (
                          <p class="FrontSheet-row-text" lang={row.summary.lang}>
                            {row.summary.text}
                          </p>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
