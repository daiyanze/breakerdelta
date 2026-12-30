/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { SubscribeForm, type SubscribeFormProps } from "../SubscribeForm/SubscribeForm.tsx";
import { AreaChart } from "../WavePeek/AreaChart.tsx";
import { type AreaBox, area } from "../WavePeek/area.ts";
import WavePeek, { type WavePeekProps } from "../WavePeek/WavePeek.island.tsx";

export interface FrontSheetImage {
  src: string;
  width: number | null;
  height: number | null;
  credit: { text: string; href: string };
}

export interface FrontSheetStory {
  href: string;
  title: { text: string; lang: string };
  deck?: { text: string; lang: string };
  text?: { paragraphs: readonly string[]; lang: string };
  trend: readonly number[];
  peek?: Pick<WavePeekProps, "api" | "label">;
  meta: string;
  fresh?: string;
  image?: FrontSheetImage;
  wire?: {
    title: string;
    items: readonly { source: string; title: { text: string; lang: string }; href?: string }[];
    all: string;
  };
}

export interface FrontSheetCell {
  span: 2 | 3 | 4;
  stories: readonly { story: FrontSheetStory; role: "lead" | "main" | "sub"; columns?: 1 | 2 }[];
  subscribe?: boolean;
}

export interface FrontSheetBriefs {
  title: string;
  note: string;
  groups: readonly {
    name: string;
    count: string;
    rows: readonly {
      href: string;
      title: { text: string; lang: string };
      height: number;
      summary?: { text: string; lang: string };
    }[];
  }[];
}

export interface FrontSheetProps {
  name: string;
  heading?: { page: string; title: string; note: string };
  banner?: boolean;
  bands: readonly (readonly FrontSheetCell[])[];
  points: number;
  peek?: Pick<WavePeekProps, "until" | "more" | "lang" | "timeZone">;
  subscribe?: SubscribeFormProps;
  briefs?: FrontSheetBriefs;
}

const CHART: AreaBox = { width: 84, height: 22 };

type Charts = Pick<FrontSheetProps, "points" | "peek">;

function byline(story: FrontSheetStory, max: number, { points, peek }: Charts): JSX.Element {
  const drawn = area(story.trend, { max, points, box: CHART });
  return (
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
