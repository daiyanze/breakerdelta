/** @jsxImportSource preact */
/**
 * The front page's mosaic (owner, 2026-12-19, design "B2";
 * `design/system/components/Mosaic`): the edition's tallest waves as square
 * tiles on one grid, read left to right and top to bottom by rank. The
 * lead tile is three columns by two rows, with its wave height on a small
 * `sun` block at its foot, clear of the words (owner, 2026-12-20: the
 * quarter sun it stood on took room and ran under the headline); the next
 * five waves are wide tiles, the four after them single ones. The lead and
 * the wide tiles carry the wave's summary under the headline. The last
 * tile is not a wave: the subscribe form on `sun`, where Delta naps on a
 * pile of papers (owner, 2026-12-20: the form stood in a column beside
 * the lead before, and that column went to the news tiles); on a site
 * that sends no email it is the way to the whole ranking, on `tint`.
 * Under the tiles, the waves the mosaic has no room for are a list in
 * columns, with the link to the whole ranking. No rule, no
 * frame and no shadow: a tile is told from its neighbour by its ground,
 * which also says the wave's state. Styles: `Mosaic.css`.
 *
 * Everything works without JavaScript; the form is its own island.
 */
import type { VNode } from "preact";
import { Mascot } from "../Mascot/Mascot.tsx";
import { SubscribeForm, type SubscribeFormProps } from "../SubscribeForm/SubscribeForm.tsx";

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
  rows: readonly Omit<MosaicStory, "meta">[];
  /** The link to the whole ranking; left out when the list holds every wave. */
  all?: { href: string; text: string };
}

export interface MosaicProps {
  /** The section's name, "Front page"; read out, not shown. */
  name: string;
  lead: MosaicLead;
  /** The waves after the lead, by rank: the first five are wide tiles, the next four single ones. */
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
export const MOSAIC_WIDE = 5;
/** Waves the mosaic holds as tiles, the lead included. */
export const MOSAIC_TILES = 10;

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

function tile(story: MosaicStory, i: number): VNode {
  const wide = i < MOSAIC_WIDE;
  return (
    <article
      key={story.href}
      class="Mosaic-tile"
      data-size={wide ? "wide" : "single"}
      data-tone={story.tone}
      {...(i < 2 ? { "data-top": true } : {})}
    >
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
      {wide ? <p class="Mosaic-meta">{story.meta}</p> : null}
    </article>
  );
}

/** Delta, napping on a pile of papers at the foot of the last tile. */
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

export function Mosaic(props: MosaicProps): VNode {
  const { lead, subscribe, all, more } = props;
  return (
    <section class="Mosaic" aria-label={props.name}>
      <div class="Mosaic-grid">
        <article class="Mosaic-lead" data-tone={lead.tone}>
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
            <p class="Mosaic-lead-meta">{lead.meta}</p>
            <p class="Mosaic-height">
              <span class="Mosaic-height-note">{lead.heightLabel}</span>
              {number(lead, "Mosaic-height-number")}
            </p>
          </div>
        </article>
        {props.stories.slice(0, MOSAIC_TILES - 1).map(tile)}
        {subscribe !== undefined ? (
          <div class="Mosaic-subscribe">
            <SubscribeForm {...subscribe} />
            {cat}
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
          <ol class="Mosaic-more-list">
            {more.rows.map((row) => (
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
