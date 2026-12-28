/** @jsxImportSource preact */
/**
 * The landing page's front page (owner, 2026-12-28; SPEC.md): the page set
 * as one newspaper front page about the product. A banner headline and its
 * deck; the article on how a wave is measured beside the picture of one
 * wave; today's news from the first live beat beside the subscription
 * coupon; the sea report beside three classified notices; the index of
 * beats and pages. Server-rendered; the coupon's form and the notices'
 * copy buttons are the page's own islands.
 */
import type { ComponentChildren, VNode } from "preact";
import { Button } from "../../primitives/Button/Button.tsx";
import CopyLink from "../../primitives/CopyLink/CopyLink.island.tsx";
import { Mascot } from "../Mascot/Mascot.tsx";
import { area } from "../WavePeek/area.ts";

export interface FrontLink {
  href: string;
  label: string;
}

/** A headline: the model's in the page's language, or the source's own with its language. */
export interface FrontHeadline {
  text: string;
  /** A BCP 47 tag when the text is not in the page's language. */
  lang?: string;
  href: string;
}

export interface FrontWave {
  /** The figure's accessible name. */
  label: string;
  /** The line over the headline: "Up right now". */
  kicker: string;
  headline: FrontHeadline;
  /** The stamp's word: "Wave". */
  stamp: string;
  /** Finished facts under the headline: sources, echoes, height. */
  facts: readonly string[];
  /** The wave's heights at the runs of the last day, oldest first (the board's `trend`). */
  trend: readonly number[];
  /** How many runs a full day of `trend` holds: a younger wave's chart is narrower. */
  points: number;
  /** What the chart shows, under it. */
  caption: string;
}

export interface FrontStory {
  headline: FrontHeadline;
  /** One line under the headline: sources and echoes. */
  meta: string;
  /** The summary; the lead story's only. */
  summary?: string;
}

export interface LandingFrontProps {
  /** The page's `h1`, in parts that each stay on one line. */
  banner: readonly string[];
  deck: string;
  article: {
    title: string;
    paragraphs: readonly string[];
    /** The main action, then the second. */
    actions: readonly [FrontLink, FrontLink];
  };
  /** The picture of one wave; absent when the beat's board did not answer or holds no wave. */
  wave?: FrontWave;
  /** Today's news: the lead and the stories after it; absent as `wave` is. */
  news?: {
    title: string;
    lead: FrontStory;
    more: readonly FrontStory[];
    front: FrontLink;
  };
  coupon: {
    title: string;
    /** What to do instead, shown with `feed` when there is no form. */
    text?: string;
    /** The form (`SubscribeForm`), whose label is the coupon's line; absent when no live beat sends mail. */
    form?: ComponentChildren;
    /** The line under the form. */
    fine: string;
    /** The link shown in place of the form. */
    feed?: FrontLink;
  };
  /** The sea report: the board's figures; absent as `wave` is. */
  sea?: {
    title: string;
    figures: readonly { value: string; label: string }[];
    note: string;
  };
  notices: {
    title: string;
    items: readonly {
      title: string;
      text: string;
      code: string;
      /** The code block's accessible name. */
      codeLabel: string;
    }[];
    copy: { label: string; copied: string; failed: string };
  };
  index: {
    title: string;
    rows: readonly { link: FrontLink; note: string; live?: string }[];
  };
}

function Headline({ headline }: { headline: FrontHeadline }): VNode {
  return (
    <a href={headline.href} {...(headline.lang === undefined ? {} : { lang: headline.lang })}>
      {headline.text}
    </a>
  );
}

function Label({ id, text }: { id: string; text: string }): VNode {
  return (
    <h2 class="LandingFront-label" id={id}>
      {text}
    </h2>
  );
}

/** The chart's own units; the sheet sets its drawn size. */
const CHART = { width: 640, height: 170 };

function Wave({ wave }: { wave: FrontWave }): VNode {
  const drawn = area(wave.trend, {
    max: Math.max(...wave.trend, 0),
    points: wave.points,
    box: CHART,
  });
  return (
    <figure class="LandingFront-wave" aria-label={wave.label}>
      <p class="LandingFront-stamp" aria-hidden="true">
        {wave.stamp}
      </p>
      <p class="LandingFront-kicker">{wave.kicker}</p>
      <p class="LandingFront-wave-headline">
        <Headline headline={wave.headline} />
      </p>
      <ul class="LandingFront-facts">
        {wave.facts.map((fact) => (
          <li key={fact}>{fact}</li>
        ))}
      </ul>
      {drawn === null ? null : (
        <svg
          class="LandingFront-chart"
          viewBox={`0 0 ${drawn.width} ${drawn.height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path class="LandingFront-water" d={drawn.d} />
          <path class="LandingFront-line" d={drawn.line} />
        </svg>
      )}
      <figcaption class="LandingFront-caption">{wave.caption}</figcaption>
    </figure>
  );
}

export function LandingFront(props: LandingFrontProps): VNode {
  const { article, wave, news, coupon, sea, notices, index } = props;
  return (
    <div class="LandingFront">
      <h1 class="LandingFront-banner">
        {props.banner.map((part) => (
          <span key={part}>{part}</span>
        ))}
      </h1>
      <p class="LandingFront-deck">{props.deck}</p>

      <div class="LandingFront-row">
        <article class="LandingFront-article" data-alone={wave === undefined ? "" : undefined}>
          <h2 class="LandingFront-article-title" id="how">
            {article.title}
          </h2>
          {article.paragraphs.map((text) => (
            <p key={text}>{text}</p>
          ))}
          <div class="LandingFront-actions">
            <Button href={article.actions[0].href} variant="solid">
              {article.actions[0].label}
            </Button>
            <Button href={article.actions[1].href}>{article.actions[1].label}</Button>
          </div>
        </article>
        {wave === undefined ? null : <Wave wave={wave} />}
      </div>

      <div class="LandingFront-row">
        {news === undefined ? null : (
          <section class="LandingFront-news" aria-labelledby="news">
            <Label id="news" text={news.title} />
            <article class="LandingFront-lead">
              <h3 class="LandingFront-lead-headline">
                <Headline headline={news.lead.headline} />
              </h3>
              {news.lead.summary === undefined ? null : (
                <p class="LandingFront-summary">{news.lead.summary}</p>
              )}
              <p class="LandingFront-meta">{news.lead.meta}</p>
            </article>
            <ol class="LandingFront-more">
              {news.more.map((story) => (
                <li key={story.headline.href}>
                  <h3 class="LandingFront-more-headline">
                    <Headline headline={story.headline} />
                  </h3>
                  <p class="LandingFront-meta">{story.meta}</p>
                </li>
              ))}
            </ol>
            <a class="LandingFront-go" href={news.front.href}>
              {news.front.label}
            </a>
          </section>
        )}
        <aside
          class="LandingFront-coupon"
          aria-labelledby="subscribe"
          data-alone={news === undefined ? "" : undefined}
        >
          <span class="LandingFront-scissors" aria-hidden="true">
            ✂
          </span>
          <span class="LandingFront-gull">
            <Mascot mascot="breaker" pose="letter" />
          </span>
          <h2 class="LandingFront-coupon-title" id="subscribe">
            {coupon.title}
          </h2>
          {coupon.text === undefined ? null : <p class="LandingFront-coupon-text">{coupon.text}</p>}
          {coupon.form ?? null}
          {coupon.feed === undefined ? null : (
            <Button href={coupon.feed.href}>{coupon.feed.label}</Button>
          )}
          <p class="LandingFront-fine">{coupon.fine}</p>
        </aside>
      </div>

      <div class="LandingFront-row">
        {sea === undefined ? null : (
          <section class="LandingFront-sea" aria-labelledby="sea">
            <Label id="sea" text={sea.title} />
            <dl class="LandingFront-figures">
              {sea.figures.map((figure) => (
                <div key={figure.label}>
                  <dt>{figure.label}</dt>
                  <dd>{figure.value}</dd>
                </div>
              ))}
            </dl>
            <p class="LandingFront-sea-note">{sea.note}</p>
          </section>
        )}
        <section
          class="LandingFront-notices"
          aria-labelledby="run"
          data-alone={sea === undefined ? "" : undefined}
        >
          <Label id="run" text={notices.title} />
          <ul class="LandingFront-ads">
            {notices.items.map((item) => (
              <li class="LandingFront-ad" key={item.code}>
                <h3 class="LandingFront-ad-title">{item.title}</h3>
                <p class="LandingFront-ad-text">{item.text}</p>
                <section class="LandingFront-code" tabindex={0} aria-label={item.codeLabel}>
                  <pre>
                    <code>{item.code}</code>
                  </pre>
                </section>
                <CopyLink text={item.code} {...notices.copy} />
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section class="LandingFront-index" aria-labelledby="beats">
        <Label id="beats" text={index.title} />
        <ul class="LandingFront-rows">
          {index.rows.map((row) => (
            <li key={row.link.href + row.link.label}>
              <a class="LandingFront-row-name" href={row.link.href}>
                {row.link.label}
              </a>
              {row.live === undefined ? null : <span class="LandingFront-live">{row.live}</span>}
              <span class="LandingFront-leader" aria-hidden="true" />
              <span class="LandingFront-row-note">{row.note}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
