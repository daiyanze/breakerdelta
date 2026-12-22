/** @jsxImportSource preact */
/**
 * The blocks under the front page's news (owner, 2026-12-22, the sixth
 * design of the redesign; `design/system/components/FrontBlocks`): the
 * waves this site had before the mainstream press, the report's guide in
 * two sentences with the waves each is about, the week's tallest waves
 * beside the top wave of each section, and the new launches. Each is a
 * heading and its items, with no line between them and no note under the
 * heading; a block with nothing to show is left out by the page. Styles:
 * `FrontBlocks.css`.
 */
import type { VNode } from "preact";

/** Text in its own language. */
interface Words {
  text: string;
  lang: string;
}

export interface FrontEarly {
  /** "Before the mainstream press". */
  title: string;
  /** What the number counts: "hours". */
  unit: string;
  items: readonly { href: string; hours: number; title: Words }[];
}

export interface FrontGuide {
  /** The guide's own headline, or the reports' name when there is none. */
  title: Words;
  /** The navigation's name, read out: "Daily, weekly, monthly". */
  label: string;
  links: readonly { href: string; text: string }[];
  /** At most two are drawn side by side. */
  paragraphs: readonly {
    text: Words;
    waves: readonly { href: string; height: number; title: Words }[];
  }[];
}

export interface FrontWeek {
  /** "Tallest this week". */
  title: string;
  items: readonly { href: string; height: number; title: Words }[];
}

export interface FrontSections {
  /** "Top of each section". */
  title: string;
  /** `id` is where the section bar's link leads. */
  items: readonly { id: string; name: string; href: string; title: Words }[];
}

export interface FrontLaunches {
  id: string;
  /** "New launches". */
  title: string;
  items: readonly { href: string; title: Words; note?: Words; meta: string }[];
}

export interface FrontBlocksProps {
  early?: FrontEarly;
  guide?: FrontGuide;
  week?: FrontWeek;
  sections?: FrontSections;
  launches?: FrontLaunches;
}

const link = (cls: string, href: string, title: Words) => (
  <a class={cls} href={href} lang={title.lang}>
    {title.text}
  </a>
);

const early = ({ title, unit, items }: FrontEarly) => (
  <section class="FrontBlocks-block" aria-label={title}>
    <h2 class="FrontBlocks-name">{title}</h2>
    <ul class="FrontBlocks-early">
      {items.map((item) => (
        <li key={item.href} class="FrontBlocks-early-item">
          <p class="FrontBlocks-hours">
            <span class="FrontBlocks-hours-number">{item.hours}</span> {unit}
          </p>
          <h3 class="FrontBlocks-title">{link("FrontBlocks-link", item.href, item.title)}</h3>
        </li>
      ))}
    </ul>
  </section>
);

const guide = ({ title, label, links, paragraphs }: FrontGuide) => (
  <section class="FrontBlocks-block" aria-label={title.text}>
    <div class="FrontBlocks-guide-head">
      <h2 class="FrontBlocks-guide-title" lang={title.lang}>
        {title.text}
      </h2>
      <nav class="FrontBlocks-reports" aria-label={label}>
        {links.map((l) => (
          <a key={l.href} class="FrontBlocks-report" href={l.href}>
            {l.text}
          </a>
        ))}
      </nav>
    </div>
    {paragraphs.length === 0 ? null : (
      <div class="FrontBlocks-guide">
        {paragraphs.map((p) => (
          <div key={p.text.text}>
            <p class="FrontBlocks-text" lang={p.text.lang}>
              {p.text.text}
            </p>
            <ul class="FrontBlocks-list" data-size="small">
              {p.waves.map(wave)}
            </ul>
          </div>
        ))}
      </div>
    )}
  </section>
);

function wave(w: FrontWeek["items"][number]): VNode {
  return (
    <li key={w.href} class="FrontBlocks-wave">
      <span class="FrontBlocks-number">{Math.round(w.height)}</span>
      {link("FrontBlocks-wave-link", w.href, w.title)}
    </li>
  );
}

const week = ({ title, items }: FrontWeek) => (
  <section aria-label={title}>
    <h2 class="FrontBlocks-name">{title}</h2>
    <ol class="FrontBlocks-list">{items.map(wave)}</ol>
  </section>
);

const sections = ({ title, items }: FrontSections) => (
  <section aria-label={title}>
    <h2 class="FrontBlocks-name">{title}</h2>
    <ul class="FrontBlocks-sections">
      {items.map((item) => (
        <li key={item.id} class="FrontBlocks-section" id={item.id}>
          <strong class="FrontBlocks-category">{item.name}</strong>
          {link("FrontBlocks-wave-link", item.href, item.title)}
        </li>
      ))}
    </ul>
  </section>
);

const launches = ({ id, title, items }: FrontLaunches) => (
  <section class="FrontBlocks-block" aria-label={title} id={id}>
    <h2 class="FrontBlocks-name">{title}</h2>
    <ul class="FrontBlocks-launches">
      {items.map((item) => (
        <li key={item.href} class="FrontBlocks-launch">
          <h3 class="FrontBlocks-title">{link("FrontBlocks-link", item.href, item.title)}</h3>
          {item.note === undefined ? null : (
            <p class="FrontBlocks-note" lang={item.note.lang}>
              {item.note.text}
            </p>
          )}
          <p class="FrontBlocks-meta">{item.meta}</p>
        </li>
      ))}
    </ul>
  </section>
);

export function FrontBlocks(props: FrontBlocksProps): VNode {
  const both = props.week !== undefined && props.sections !== undefined;
  return (
    <div class="FrontBlocks">
      {props.early === undefined ? null : early(props.early)}
      {props.guide === undefined ? null : guide(props.guide)}
      {props.week === undefined && props.sections === undefined ? null : (
        <div class="FrontBlocks-pair" {...(both ? { "data-both": true } : {})}>
          {props.week === undefined ? null : week(props.week)}
          {props.sections === undefined ? null : sections(props.sections)}
        </div>
      )}
      {props.launches === undefined ? null : launches(props.launches)}
    </div>
  );
}
