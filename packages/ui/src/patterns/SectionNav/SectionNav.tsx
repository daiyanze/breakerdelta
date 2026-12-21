/** @jsxImportSource preact */
/**
 * The front page's section bar (owner, 2026-12-20): one row of the
 * categories between the masthead and the news. A name is a link to its
 * category's place on the page; the chevron beside it is a button that
 * opens the category's panel, which a pointer on the name opens too. The
 * panel: the category, its tallest wave with what the sources say of it,
 * and the next waves. Spec: `SPEC.md`; styles: `SectionNav.css`.
 *
 * The chevron is a `<details>` drop-down menu (`MENU_ATTRIBUTE`, #112): it
 * opens from a tap or the keyboard without JavaScript, the loader closes
 * it on Esc or a click outside, and the browser keeps one open at a time
 * (the shared `name`).
 */
import type { VNode } from "preact";
import { MENU_ATTRIBUTE } from "../../runtime/menu.ts";

export interface SectionNavWave {
  href: string;
  /** The wave's title, with its own language. */
  title: { text: string; lang: string };
  /**
   * The wave's height; shown whole, as every wave number is. Left out for
   * a row that is not a wave (the 新品 section's launches): no number.
   */
  height?: number;
  /** Formed today: the number is red. */
  isNew: boolean;
  /** What the sources say, in the page's language; shown for the first wave only. */
  summary?: { text: string; lang: string };
}

export interface SectionNavItem {
  /** The category's key: the list's key, never shown. */
  key: string;
  /** Its name in the page's language. */
  name: string;
  /** Where the name leads: the category's place on the page. */
  href: string;
  /** The chevron button's name, e.g. "Models: show its waves". */
  toggle: string;
  /** "3 waves", under the name in the panel. */
  count: string;
  /** The panel's link to the same place, e.g. "See this section". */
  all: string;
  /** Its waves, tallest first: the first is the panel's lead, the next `SECTION_NAV_MORE` its rows. */
  waves: SectionNavWave[];
  /** This section's words over the lead, in place of the bar's `leadLabel` (the 新品 section's). */
  leadLabel?: string;
  /** This section's words over the rows, in place of the bar's `moreLabel`. */
  moreLabel?: string;
}

export interface SectionNavProps {
  /** The navigation's name, e.g. "Sections". */
  label: string;
  /** The words over a panel's lead wave, e.g. "Tallest wave". */
  leadLabel: string;
  /** The words over a panel's rows, e.g. "Also in this section". */
  moreLabel: string;
  /** The words beside the lead's height, e.g. "Wave height". */
  heightLabel: string;
  sections: SectionNavItem[];
  /** The key of the section whose panel starts open: the catalog's, and a page's never. */
  open?: string;
}

/** Waves a panel lists under its lead. */
export const SECTION_NAV_MORE = 5;

/** The `name` the panels share, so the browser keeps one open at a time. */
const GROUP = "section-nav";

const number = (wave: SectionNavWave, cls: string): VNode | null =>
  wave.height === undefined ? null : (
    <span class={cls} {...(wave.isNew ? { "data-new": "true" } : {})}>
      {Math.round(wave.height)}
    </span>
  );

function panel(section: SectionNavItem, props: SectionNavProps): VNode | null {
  const [lead, ...rest] = section.waves;
  if (lead === undefined) return null;
  return (
    <div class="SectionNav-panel">
      <div class="SectionNav-about">
        <p class="SectionNav-name">{section.name}</p>
        <p class="SectionNav-count">{section.count}</p>
        <a class="SectionNav-all" href={section.href}>
          {section.all}
        </a>
      </div>
      <div class="SectionNav-lead">
        <p class="SectionNav-label">{section.leadLabel ?? props.leadLabel}</p>
        <p class="SectionNav-lead-title">
          <a class="SectionNav-lead-link" href={lead.href} lang={lead.title.lang}>
            {lead.title.text}
          </a>
        </p>
        {lead.summary === undefined ? null : (
          <p class="SectionNav-summary" lang={lead.summary.lang}>
            {lead.summary.text}
          </p>
        )}
        {lead.height === undefined ? null : (
          <p class="SectionNav-height">
            <span class="SectionNav-height-note">{props.heightLabel}</span>
            {number(lead, "SectionNav-height-number")}
          </p>
        )}
      </div>
      {rest.length === 0 ? null : (
        <div class="SectionNav-more">
          <p class="SectionNav-label">{section.moreLabel ?? props.moreLabel}</p>
          <ul class="SectionNav-waves">
            {rest.slice(0, SECTION_NAV_MORE).map((wave) => (
              <li key={wave.href}>
                <a class="SectionNav-wave" href={wave.href}>
                  {number(wave, "SectionNav-number")}
                  <span class="SectionNav-title" lang={wave.title.lang}>
                    {wave.title.text}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function SectionNav(props: SectionNavProps): VNode | null {
  if (props.sections.length === 0) return null;
  return (
    <nav class="SectionNav" aria-label={props.label}>
      <ul class="SectionNav-list">
        {props.sections.map((section) => (
          <li class="SectionNav-item" key={section.key}>
            <a class="SectionNav-link" href={section.href}>
              {section.name}
            </a>
            {section.waves.length === 0 ? null : (
              <details
                class="SectionNav-menu"
                name={GROUP}
                {...{ [MENU_ATTRIBUTE]: "" }}
                open={props.open === section.key}
              >
                <summary class="SectionNav-toggle" aria-label={section.toggle}>
                  <svg class="SectionNav-chevron" viewBox="0 0 12 8" aria-hidden="true">
                    <path d="M1 1.5l5 5 5-5" />
                  </svg>
                </summary>
                {panel(section, props)}
              </details>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
