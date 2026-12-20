/** @jsxImportSource preact */
/**
 * The front page's mosaic (owner, 2026-12-19, design "B2";
 * `design/system/components/Mosaic`): the edition's tallest waves as square
 * tiles on one grid, read left to right and top to bottom by rank. The
 * lead tile is a row of its own, its news image at the left and its words
 * at the right, with its wave height on a small `sun` block at its foot,
 * clear of the words (owner, 2026-12-20: the quarter sun it stood on took
 * room and ran under the headline); the next six waves are wide tiles,
 * three across, each with its news image above its words, and the four
 * after them single ones with no image (owner, 2026-12-20, design "J").
 * A news image (ADR 0031) is the publisher's, hotlinked, shown whole in a
 * 16:9 frame and never cropped; a wave with none is a tile of words with
 * a larger headline. The lead and
 * the wide tiles carry the wave's summary under the headline. The last
 * tile is not a wave: the subscribe form on `sun`, whose button is a
 * small newsstand, an awning over it and Delta lying on its roof, the
 * newsstand's own cat that wakes at a click and jumps away at a double
 * click (owner, 2026-12-20: the form stood in a column beside the lead
 * before, and that column went to the news tiles; then the cat moved from
 * a pile of papers onto the button); on a site that sends no email it is
 * the way to the whole ranking, on `tint`, where Delta naps on a pile of
 * papers.
 * Under the tiles, the waves the mosaic has no room for are a list in
 * columns, with the link to the whole ranking. No rule, no
 * frame and no shadow: a tile is told from its neighbour by its ground,
 * which also says the wave's state. Styles: `Mosaic.css`.
 *
 * Everything works without JavaScript; the form is its own island.
 */
import type { VNode } from "preact";
import { Mascot } from "../Mascot/Mascot.tsx";
import NewsstandCat from "../NewsstandCat/NewsstandCat.island.tsx";
import { SubscribeForm, type SubscribeFormProps } from "../SubscribeForm/SubscribeForm.tsx";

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

/** How a wave is doing, which is its tile's ground: formed today, going out, or neither. */
export type MosaicTone = "new" | "fading" | "up";

export interface MosaicStory {
  href: string;
  /** The headline, in its own language. */
  title: { text: string; lang: string };
  /** The wave height, a whole number. */
  height: number;
  tone: MosaicTone;
  /** The change in words: "New", "Up 12%", "Down 21%"; empty for a level wave. */
  delta: string;
  /** One line under a wide tile's headline: "6 independent sources, 31 echoes". */
  meta: string;
  /**
   * The wave's summary in its own language, under the headline of the lead
   * and of a wide tile, cut to a few lines; left out when it has none.
   */
  summary?: { text: string; lang: string };
  /**
   * The wave's news image, in the lead and in a wide tile; left out when
   * the wave has none or the site shows none. A single tile draws none.
   */
  image?: MosaicImage;
}

export interface MosaicLead extends MosaicStory {
  /** The flag before the kicker: "Lead". */
  flag: string;
  /** What the lead is: "Tallest wave of the 14:00 edition". */
  kicker: string;
  /** What the number is and how it moved, shown beside it: "Wave height, up 63% in 24 hours". */
  heightLabel: string;
}

/** The tile that leads to every wave: its words are the link. */
export interface MosaicAll {
  href: string;
  /** "See all of today's waves". */
  text: string;
}

export interface MosaicMore {
  /** "17 more waves". */
  title: string;
  /** "By height, from rank 11." */
  note: string;
  /**
   * By rank. When one of the first `MOSAIC_MORE_TILES` has a news image,
   * those are small tiles, four across, each image above its number and
   * title (owner, 2026-12-20, design "L3"), and the rows after them the
   * list; with no image among them every row is in the list.
   */
  rows: readonly Omit<MosaicStory, "meta">[];
  /** The link to the whole ranking; left out when the list holds every wave. */
  all?: { href: string; text: string };
}

export interface MosaicProps {
  /** The section's name, "Front page"; read out, not shown. */
  name: string;
  lead: MosaicLead;
  /** The waves after the lead, by rank: the first six are wide tiles, the next four single ones. */
  stories: readonly MosaicStory[];
  /**
   * The subscribe form, in the last tile, where Delta naps (owner,
   * 2026-12-20: it stood beside the lead before, and its column went to
   * the news tiles). Left out when the site sends no email. Pass it
   * without `art`: the tile has Delta.
   */
  subscribe?: SubscribeFormProps;
  /** The last tile when there is no form: the way to the whole ranking. With a form, pass the link as `more.all`. */
  all?: MosaicAll;
  /** The waves after the tiles; left out when there are none. */
  more?: MosaicMore;
}

/** Wide tiles after the lead; the tiles after them are single. */
export const MOSAIC_WIDE = 6;
/** Waves the mosaic holds as tiles, the lead included. */
export const MOSAIC_TILES = 11;
/** The first waves after the tiles that are small tiles with their news image, when one of them has one. */
export const MOSAIC_MORE_TILES = 8;

const number = (story: Pick<MosaicStory, "height" | "tone">, cls: string) => (
  <span class={cls} {...(story.tone === "new" ? { "data-new": true } : {})}>
    {Math.round(story.height)}
  </span>
);

const summary = (story: Pick<MosaicStory, "summary">) =>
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

/** The line of sources, and after it the image's credit, a link to the echo it came from. */
const sources = (story: MosaicStory, cls: string, image: MosaicImage | undefined) =>
  image === undefined ? (
    <p class={cls}>{story.meta}</p>
  ) : (
    <p class={cls}>
      <span>{story.meta}</span>
      <a class="Mosaic-credit" href={image.credit.href}>
        {image.credit.text}
      </a>
    </p>
  );

function tile(story: MosaicStory, i: number): VNode {
  const wide = i < MOSAIC_WIDE;
  const image = wide ? story.image : undefined;
  return (
    <article
      key={story.href}
      class="Mosaic-tile"
      data-size={wide ? "wide" : "single"}
      data-tone={story.tone}
      {...(image === undefined ? {} : { "data-picture": true })}
    >
      {image === undefined ? null : picture(image, false)}
      <p class="Mosaic-figures">
        {number(story, "Mosaic-number")}
        {story.delta === "" ? null : <span class="Mosaic-delta">{story.delta}</span>}
      </p>
      <h3 class="Mosaic-title">
        <a class="Mosaic-link" href={story.href} lang={story.title.lang}>
          {story.title.text}
        </a>
      </h3>
      {wide ? summary(story) : null}
      {wide ? sources(story, "Mosaic-meta", image) : null}
    </article>
  );
}

/** A wave after the tiles as a small tile: its news image, or none, above its number and title. */
function small(row: MosaicMore["rows"][number]): VNode {
  const image = row.image;
  return (
    <li key={row.href}>
      <article
        class="Mosaic-small"
        data-tone={row.tone}
        {...(image === undefined ? {} : { "data-picture": true })}
      >
        {image === undefined ? null : picture(image, false)}
        <div class="Mosaic-small-words">
          <p class="Mosaic-figures">
            {number(row, "Mosaic-row-number")}
            {row.delta === "" ? null : <span class="Mosaic-delta">{row.delta}</span>}
          </p>
          <h4 class="Mosaic-small-title">
            <a class="Mosaic-link" href={row.href} lang={row.title.lang}>
              {row.title.text}
            </a>
          </h4>
          {image === undefined ? null : (
            <p class="Mosaic-small-credit">
              <a class="Mosaic-credit" href={image.credit.href}>
                {image.credit.text}
              </a>
            </p>
          )}
        </div>
      </article>
    </li>
  );
}

/** Delta, napping on a pile of papers at the foot of the tile to the whole ranking. */
const cat = (
  <div class="Mosaic-cat" aria-hidden="true">
    <Mascot mascot="delta" pose="napping" />
    <span class="Mosaic-pile">
      <span class="Mosaic-sheet" />
      <span class="Mosaic-sheet" />
      <span class="Mosaic-sheet" />
    </span>
  </div>
);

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
  const { lead, subscribe, all, more } = props;
  const first = more?.rows.slice(0, MOSAIC_MORE_TILES) ?? [];
  const tiles = first.some((row) => row.image !== undefined) ? first : [];
  const listed = more?.rows.slice(tiles.length) ?? [];
  return (
    <section class="Mosaic" aria-label={props.name}>
      <div class="Mosaic-grid">
        <article
          class="Mosaic-lead"
          data-tone={lead.tone}
          {...(lead.image === undefined ? {} : { "data-picture": true })}
        >
          {lead.image === undefined ? null : picture(lead.image, true)}
          <div class="Mosaic-lead-words">
            <p class="Mosaic-kicker">
              <strong class="Mosaic-flag">{lead.flag}</strong>
              <span>{lead.kicker}</span>
            </p>
            <h2 class="Mosaic-lead-title">
              <a class="Mosaic-link" href={lead.href} lang={lead.title.lang}>
                {lead.title.text}
              </a>
            </h2>
            {summary(lead)}
            <div class="Mosaic-lead-foot">
              {sources(lead, "Mosaic-lead-meta", lead.image)}
              <p class="Mosaic-height">
                <span class="Mosaic-height-note">{lead.heightLabel}</span>
                {number(lead, "Mosaic-height-number")}
              </p>
            </div>
          </div>
        </article>
        {props.stories.slice(0, MOSAIC_TILES - 1).map(tile)}
        {subscribe !== undefined ? (
          <div class="Mosaic-subscribe">
            <SubscribeForm {...subscribe} />
            {stand}
          </div>
        ) : all === undefined ? null : (
          <div class="Mosaic-whole">
            <h3 class="Mosaic-whole-title">
              <a class="Mosaic-whole-link" href={all.href}>
                {all.text}
              </a>
            </h3>
            {cat}
          </div>
        )}
      </div>
      {more === undefined ? null : (
        <div class="Mosaic-more">
          <div class="Mosaic-more-head">
            <h3 class="Mosaic-more-title">{more.title}</h3>
            <p class="Mosaic-more-note">{more.note}</p>
            {more.all === undefined ? null : (
              <a class="Mosaic-all" href={more.all.href}>
                {more.all.text}
              </a>
            )}
          </div>
          {tiles.length === 0 ? null : <ol class="Mosaic-small-list">{tiles.map(small)}</ol>}
          <ol class="Mosaic-more-list" {...(tiles.length === 0 ? {} : { start: tiles.length + 1 })}>
            {listed.map((row) => (
              <li key={row.href}>
                <a class="Mosaic-row" href={row.href}>
                  {number(row, "Mosaic-row-number")}
                  <span class="Mosaic-row-title" lang={row.title.lang}>
                    {row.title.text}
                  </span>
                  {row.delta === "" ? null : (
                    <span class="Mosaic-row-delta" data-tone={row.tone}>
                      {row.delta}
                    </span>
                  )}
                </a>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
