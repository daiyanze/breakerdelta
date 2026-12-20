/** @jsxImportSource preact */
/**
 * The front page's section bar (owner, 2026-12-20): one row of the
 * categories between the masthead and the news, each a link to its place
 * on the page, and under a pointer a panel with that category's tallest
 * waves. Spec: `SPEC.md`; styles: `SectionNav.css`.
 */
import type { VNode } from "preact";

export interface SectionNavWave {
  href: string;
  /** The wave's title, with its own language. */
  title: { text: string; lang: string };
  /** The wave's height; shown whole, as every wave number is. */
  height: number;
  /** Formed today: the number is red. */
  isNew: boolean;
}

export interface SectionNavItem {
  /** The category's key: the list's key, never shown. */
  key: string;
  /** Its name in the page's language. */
  name: string;
  /** Where the name leads: the category's place on the page. */
  href: string;
  /** "3 waves", beside the name in the panel. */
  count: string;
  /** The panel's link to the same place, e.g. "See this section". */
  all: string;
  /** Its waves, tallest first; the panel shows the first `SECTION_NAV_WAVES`. */
  waves: SectionNavWave[];
}

export interface SectionNavProps {
  /** The navigation's name, e.g. "Sections". */
  label: string;
  sections: SectionNavItem[];
}

/** Waves a panel shows. */
export const SECTION_NAV_WAVES = 6;

const chevron = (
  <svg class="SectionNav-chevron" viewBox="0 0 12 8" aria-hidden="true" focusable="false">
    <path d="M1 1.5l5 5 5-5" />
  </svg>
);

/**
 * The panel repeats waves the page lists under the name's link, so it is
 * for a pointer only: it is hidden from the tab order and from assistive
 * technology (`visibility` in the styles), and nothing is lost without it.
 */
function panel(section: SectionNavItem): VNode | null {
  if (section.waves.length === 0) return null;
  return (
    <div class="SectionNav-panel">
      <div class="SectionNav-about">
        <p class="SectionNav-name">{section.name}</p>
        <p class="SectionNav-count">{section.count}</p>
        <a class="SectionNav-all" href={section.href}>
          {section.all}
        </a>
      </div>
      <ul class="SectionNav-waves">
        {section.waves.slice(0, SECTION_NAV_WAVES).map((wave) => (
          <li key={wave.href}>
            <a class="SectionNav-wave" href={wave.href}>
              <span class="SectionNav-number" {...(wave.isNew ? { "data-new": "true" } : {})}>
                {Math.round(wave.height)}
              </span>
              <span class="SectionNav-title" lang={wave.title.lang}>
                {wave.title.text}
              </span>
            </a>
          </li>
        ))}
      </ul>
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
              {section.waves.length === 0 ? null : chevron}
            </a>
            {panel(section)}
          </li>
        ))}
      </ul>
    </nav>
  );
}
