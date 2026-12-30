/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { Child, JSX } from "dicranum/jsx-runtime";
import CopyLink from "../../primitives/CopyLink/CopyLink.island.tsx";
import { Mascot } from "../Mascot/Mascot.tsx";
import { area } from "../WavePeek/area.ts";

export interface FrontLink {
  href: string;
  label: string;
}

export interface FrontHeadline {
  text: string;
  lang?: string;
  href: string;
}

export interface FrontWave {
  label: string;
  kicker: string;
  headline: FrontHeadline;
  stamp: string;
  facts: readonly string[];
  trend: readonly number[];
  points: number;
  caption: string;
}

export interface FrontStory {
  headline: FrontHeadline;
  meta: string;
  summary?: string;
}

export interface LandingFrontProps {
  banner: readonly string[];
  deck: string;
  article: {
    title: string;
    paragraphs: readonly string[];
    actions: readonly [FrontLink, FrontLink];
  };
  wave?: FrontWave;
  news?: {
    title: string;
    lead: FrontStory;
    more: readonly FrontStory[];
    front: FrontLink;
  };
  coupon: {
    title: string;
    text?: string;
    form?: Child;
    fine: string;
    feed?: FrontLink;
  };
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
      codeLabel: string;
    }[];
    copy: { label: string; copied: string; failed: string };
  };
  index: {
    title: string;
    rows: readonly { link: FrontLink; note: string; live?: string }[];
  };
}

function Headline({ headline }: { headline: FrontHeadline }): JSX.Element {
  return (
    <a href={headline.href} {...(headline.lang === undefined ? {} : { lang: headline.lang })}>
      {headline.text}
    </a>
  );
}

function Label({ id, text }: { id: string; text: string }): JSX.Element {
  return (
    <h2 class="LandingFront-label" id={id}>
      {text}
    </h2>
  );
}

const CHART = { width: 640, height: 170 };

function Wave({ wave }: { wave: FrontWave }): JSX.Element {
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
          <li>{fact}</li>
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

export function LandingFront(props: LandingFrontProps): JSX.Element {
  const { article, wave, news, coupon, sea, notices, index } = props;
  return (
    <div class="LandingFront">
      <h1 class="LandingFront-banner">
        {props.banner.map((part) => (
          <span>{part}</span>
        ))}
      </h1>
      <p class="LandingFront-deck">{props.deck}</p>

      <div class="LandingFront-row">
        <article class="LandingFront-article" data-alone={wave === undefined ? "" : undefined}>
          <h2 class="LandingFront-article-title" id="how">
            {article.title}
          </h2>
          {article.paragraphs.map((text) => (
            <p>{text}</p>
          ))}
          <div class="LandingFront-actions">
            <Button href={article.actions[0].href} kind="main">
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
                <li>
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
                <div>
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
              <li class="LandingFront-ad">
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
            <li>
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
