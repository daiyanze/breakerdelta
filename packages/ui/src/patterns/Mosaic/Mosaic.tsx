/** @jsxImportSource preact */
/**
 * The front page's news (owner, 2026-12-22, the sixth design of the
 * redesign; `design/system/components/Mosaic`): the edition's tallest wave
 * with a large headline, its news image beside it and its wave height with
 * a small area chart under it; then a grid of stories, three across, each
 * a number, its chart, a headline and one sentence; the subscribe form as
 * the grid's last tile, on `sun`, whose button is a small newsstand with
 * Delta on its roof (owner, 2026-12-20); then rows of a number and a title,
 * and the link to every wave. Only the subscribe tile has a ground: the
 * stories stand on the page, told apart by space.
 *
 * A news image (ADR 0031) is the publisher's, hotlinked, shown whole in a
 * 16:9 frame and never cropped, with nothing over it. A wave with none has
 * no picture and its words take the room. Styles: `Mosaic.css`.
 *
 * Everything works without JavaScript; the form and each chart, which
 * tells the wave's echoes hour by hour (`WavePeek`), are islands.
 */
import type { VNode } from "preact";
import NewsstandCat from "../NewsstandCat/NewsstandCat.island.tsx";
import { SubscribeForm, type SubscribeFormProps } from "../SubscribeForm/SubscribeForm.tsx";
import { AreaChart } from "../WavePeek/AreaChart.tsx";
import WavePeek, { type WavePeekProps } from "../WavePeek/WavePeek.island.tsx";
import { type AreaBox, area } from "./area.ts";

/**
 * A wave's news image (ADR 0031): the publisher's preview image, an
 * `https:` address the pipeline checked, and the line that credits it.
 */
export interface MosaicImage {
  src: string;
  /** Its size when the publisher gave it; the frame holds its place either way. */
  width: number | null;
  height: number | null;
  /** Finished text, "Image: example.com", and the echo it came from. */
  credit: { text: string; href: string };
}

export interface MosaicStory {
  href: string;
  /** The headline, in its own language. */
  title: { text: string; lang: string };
  /** The wave height, a whole number. */
  height: number;
  /** Its heights over the last day, oldest first: the area chart. */
  trend: readonly number[];
  /** One short line: "6 sources, up 119%". */
  meta: string;
  /** One sentence of the wave's summary, in its own language; left out when it has none. */
  summary?: { text: string; lang: string };
  /** The wave's news image; left out when it has none or the site shows none. */
  image?: MosaicImage;
  /** Where its echoes are read when its chart is opened, and the chart's name. */
  peek?: Pick<WavePeekProps, "api" | "label">;
}

export interface MosaicLead extends MosaicStory {
  /** What the lead is, over its headline: "Tallest wave of the 11:00 edition, Nov 19". */
  kicker?: string;
  /** How the number moved, beside the chart: "Up 63% in 24 hours". */
  heightLabel: string;
}

export interface MosaicProps {
  /** The section's name, "Front page"; read out, not shown. */
  name: string;
  lead: MosaicLead;
  /** The heading over the stories: "Rising now". */
  title: string;
  /** The stories of the grid, in the order to read them. */
  stories: readonly MosaicStory[];
  /** The waves after them, a number and a title each. */
  rows?: readonly Pick<MosaicStory, "href" | "title" | "height">[];
  /** Heights in a whole day's trend: a chart with fewer is a younger wave's, and shorter. */
  points: number;
  /** What every chart that opens shares; left out, the charts only show. */
  peek?: Pick<WavePeekProps, "until" | "more" | "lang" | "timeZone">;
  /** The subscribe form, the grid's last tile; left out when the site sends no email. Pass it without `art`. */
  subscribe?: SubscribeFormProps;
  /** The link under it all: "See all 16 waves". */
  all?: { href: string; text: string };
}

/** Stories in the grid beside the subscribe tile; one more takes its place on a site with no form. */
export const MOSAIC_STORIES = 5;
/** Rows after the stories at most. */
export const MOSAIC_ROWS = 9;

/** The charts' boxes, in the proportions the stylesheet's heights are for. */
const LEAD_BOX: AreaBox = { width: 200, height: 56 };
const STORY_BOX: AreaBox = { width: 104, height: 34 };

function chart(
  story: MosaicStory,
  box: AreaBox,
  max: number,
  { points, peek }: Pick<MosaicProps, "points" | "peek">,
): VNode | null {
  const drawn = area(story.trend, { max, points, box });
  if (drawn === null) return null;
  if (peek === undefined || story.peek === undefined) return <AreaChart drawn={drawn} />;
  return <WavePeek drawn={drawn} heights={story.trend} {...peek} {...story.peek} />;
}

const summary = (story: MosaicStory) =>
  story.summary === undefined ? null : (
    <p class="Mosaic-summary" lang={story.summary.lang}>
      {story.summary.text}
    </p>
  );

/**
 * The image in its frame: whole, with no filter, tint or text over it
 * (ADR 0031, section 4), loaded from the publisher with no referrer.
 */
const picture = (image: MosaicImage, eager: boolean) => (
  <div class="Mosaic-picture">
    <img
      class="Mosaic-image"
      src={image.src}
      alt=""
      {...(image.width === null ? {} : { width: image.width })}
      {...(image.height === null ? {} : { height: image.height })}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      referrerpolicy="no-referrer"
    />
  </div>
);

/** The short line, and after it the image's credit, a link to the echo it came from. */
const sources = ({ meta, image }: MosaicStory) => (
  <p class="Mosaic-meta">
    <span>{meta}</span>
    {image === undefined ? null : (
      <a class="Mosaic-credit" href={image.credit.href}>
        {image.credit.text}
      </a>
    )}
  </p>
);

const link = (story: Pick<MosaicStory, "href" | "title">) => (
  <a class="Mosaic-link" href={story.href} lang={story.title.lang}>
    {story.title.text}
  </a>
);

const pictured = (story: MosaicStory) =>
  story.image === undefined ? {} : { "data-picture": true };

/** A stripe's width and the awning's height in its drawing, and how many stripes. */
const STRIPE = 24;
const AWNING = 27;
const STRIPES = 8;

/**
 * What makes the form's button a newsstand: Delta on the roof, the roof and
 * the striped awning, which stand in the grid cell above the button, and
 * the ground line under it. Drawings only: the button is the form's own.
 */
const stand = (
  <>
    <div class="Mosaic-stand" aria-hidden="true">
      <NewsstandCat />
      <span class="Mosaic-stand-roof" />
      <svg
        class="Mosaic-stand-awning"
        viewBox={`0 0 ${STRIPES * STRIPE} ${AWNING}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {Array.from({ length: STRIPES }, (_, i) => (
          <path
            key={i}
            class={i % 2 === 0 ? "Mosaic-stripe Mosaic-stripe-red" : "Mosaic-stripe"}
            d={`M${i * STRIPE},0 h${STRIPE} V14 a12,12 0 0 1 -${STRIPE},0 Z`}
          />
        ))}
      </svg>
    </div>
    <span class="Mosaic-stand-foot" aria-hidden="true" />
  </>
);

export function Mosaic(props: MosaicProps): VNode {
  const { lead, stories, subscribe, all } = props;
  const rows = props.rows ?? [];
  // The stories share one scale, so their charts compare; the lead, far taller, has its own.
  const top = Math.max(0, ...stories.flatMap((s) => s.trend));
  return (
    <section class="Mosaic" aria-label={props.name}>
      <article class="Mosaic-lead" {...pictured(lead)}>
        <div class="Mosaic-lead-words">
          {lead.kicker === undefined ? null : <p class="Mosaic-kicker">{lead.kicker}</p>}
          <h2 class="Mosaic-lead-title">{link(lead)}</h2>
          {summary(lead)}
          {sources(lead)}
        </div>
        <div class="Mosaic-height">
          <span class="Mosaic-height-number">{Math.round(lead.height)}</span>
          {chart(lead, LEAD_BOX, Math.max(0, ...lead.trend), props)}
          <span class="Mosaic-height-note">{lead.heightLabel}</span>
        </div>
        {lead.image === undefined ? null : picture(lead.image, true)}
      </article>
      {stories.length === 0 ? null : <h2 class="Mosaic-name">{props.title}</h2>}
      {stories.length === 0 && subscribe === undefined ? null : (
        <div class="Mosaic-grid">
          {stories.map((story) => (
            <article key={story.href} class="Mosaic-story" {...pictured(story)}>
              <div class="Mosaic-figures">
                <span class="Mosaic-number">{Math.round(story.height)}</span>
                {chart(story, STORY_BOX, top, props)}
              </div>
              {story.image === undefined ? null : picture(story.image, false)}
              <div class="Mosaic-words">
                <h3 class="Mosaic-title">{link(story)}</h3>
                {summary(story)}
                {sources(story)}
              </div>
            </article>
          ))}
          {subscribe === undefined ? null : (
            <div class="Mosaic-subscribe">
              <SubscribeForm {...subscribe} />
              {stand}
            </div>
          )}
        </div>
      )}
      {rows.length === 0 ? null : (
        <ul class="Mosaic-rows">
          {rows.map((row) => (
            <li key={row.href}>
              <a class="Mosaic-row" href={row.href}>
                <span class="Mosaic-row-number">{Math.round(row.height)}</span>
                <span class="Mosaic-row-title" lang={row.title.lang}>
                  {row.title.text}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {all === undefined ? null : (
        <p class="Mosaic-end">
          <a class="Mosaic-all" href={all.href}>
            {all.text}
          </a>
        </p>
      )}
    </section>
  );
}
