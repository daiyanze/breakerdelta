/** @jsxImportSource dicranum */
/**
 * The newspaper nameplate (owner, 2026-12-28; SPEC.md): the name set
 * large and centred as a newspaper's, the round mark before it, Breaker
 * standing on the first "e" and Delta asleep on the "D"; over it the page's
 * tools, under it the dateline and, on the site, the row of sections. The
 * landing page had it first, hence its name; the site's pages open with it
 * too. Server-rendered; the tools are the page's own (`LanguageMenu`,
 * `ThemeSwitch`).
 */
import type { Child, JSX } from "dicranum/jsx-runtime";
import { Mascot } from "../Mascot/Mascot.tsx";
import { MastheadMark } from "../Masthead/Masthead.tsx";

/** The name the mascots stand on. Another name (an instance's own `siteName`) is set plain. */
const LETTERED = "Breaker Delta";

export interface LandingNameplateLink {
  href: string;
  /** The section's name, in the page's language. */
  label: string;
  /** The page this nameplate is on. */
  current?: boolean;
}

export interface LandingNameplateProps {
  /** The front page in the page's language. */
  home: string;
  /**
   * The name, and what its link is called. "Breaker Delta" carries the
   * mascots on its letters; any other name is set in the same type with
   * none.
   */
  name: string;
  /** The name is the page's `<h1>`: on the site's front page. */
  heading?: boolean;
  /** False where the page's own picture holds the mascots (the 404 page). */
  mascots?: boolean;
  /** The dateline, absent on a page with none (the 404 page). */
  dateline?: {
    /** Its first part: the edition's line. */
    edition: string;
    /** The tear-off calendar: the month, short, and the day of the month. */
    month: string;
    day: string;
    /** The date in words, and for machines. */
    date: string;
    dateTime: string;
    /** Its last part. */
    note: string;
    /**
     * The editions before and after this one (owner's prototype,
     * 2026-12-28), on a page that is an edition: they follow the note in
     * the last part. One with no `href` is the
     * end of the run and is shown faint.
     */
    pager?: { previous: { label: string; href?: string }; next: { label: string; href?: string } };
    /**
     * The day's other editions (owner's prototype, 2026-12-28): a small
     * menu after the date, closed until asked for, that works with no
     * script. `label` names it ("Editions"); the page's own is `current`.
     */
    picker?: {
      label: string;
      items: readonly { label: string; href: string; current?: boolean }[];
    };
  };
  /** The row of sections under the dateline (the site's pages; the landing page has none). */
  nav?: { label: string; links: readonly LandingNameplateLink[] };
  /** The language menu and the theme switch. */
  children?: Child;
}

/** The dateline: a paragraph, unless it holds the editions' menu, which a paragraph cannot. */
function Line(props: { picker: boolean; children?: Child }): JSX.Element {
  return props.picker ? (
    <div class="LandingNameplate-dateline">{props.children}</div>
  ) : (
    <p class="LandingNameplate-dateline">{props.children}</p>
  );
}

export function LandingNameplate(props: LandingNameplateProps): JSX.Element {
  const mascots = props.mascots !== false;
  const line = props.dateline;
  const nav = props.nav;
  const home = (
    <a class="LandingNameplate-home" href={props.home} aria-label={props.name}>
      <MastheadMark />
      {props.name === LETTERED ? (
        // The letters are the link's name already; the mascots are decoration.
        <span class="LandingNameplate-name" aria-hidden="true">
          Br
          <span class="LandingNameplate-letter">
            e
            {mascots ? (
              <span class="LandingNameplate-gull">
                <Mascot mascot="breaker" pose="standing" />
              </span>
            ) : null}
          </span>
          aker{" "}
          <span class="LandingNameplate-letter">
            D
            {mascots ? (
              <span class="LandingNameplate-cat">
                <Mascot mascot="delta" pose="napping" />
              </span>
            ) : null}
          </span>
          elta
        </span>
      ) : (
        <span class="LandingNameplate-name LandingNameplate-own" aria-hidden="true">
          {props.name}
        </span>
      )}
    </a>
  );
  return (
    <div class="LandingNameplate">
      {props.children === undefined ? null : (
        <div class="LandingNameplate-tools">{props.children}</div>
      )}
      {props.heading === true ? <h1 class="LandingNameplate-title">{home}</h1> : home}
      {line === undefined ? null : (
        <Line picker={line.picker !== undefined}>
          <span class="LandingNameplate-edition">{line.edition}</span>
          <span class="LandingNameplate-when">
            <span class="LandingNameplate-calendar" aria-hidden="true">
              <span class="LandingNameplate-month">{line.month}</span>
              <span class="LandingNameplate-day">{line.day}</span>
            </span>
            <time datetime={line.dateTime}>{line.date}</time>
            {line.picker === undefined ? null : (
              <details class="LandingNameplate-picker">
                <summary class="LandingNameplate-pick">{line.picker.label}</summary>
                <ul class="LandingNameplate-editions">
                  {line.picker.items.map((item) => (
                    <li>
                      <a
                        class="LandingNameplate-pick-link"
                        href={item.href}
                        {...(item.current === true ? { "aria-current": "true" as const } : {})}
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </span>
          {line.pager === undefined ? (
            <span class="LandingNameplate-note">{line.note}</span>
          ) : (
            <span class="LandingNameplate-pager">
              <span class="LandingNameplate-note">{line.note}</span>
              {[line.pager.previous, line.pager.next].map((step) =>
                step.href === undefined ? (
                  <span class="LandingNameplate-step" aria-disabled="true">
                    {step.label}
                  </span>
                ) : (
                  <a class="LandingNameplate-step" href={step.href}>
                    {step.label}
                  </a>
                ),
              )}
            </span>
          )}
        </Line>
      )}
      {nav === undefined || nav.links.length === 0 ? null : (
        <nav
          class="LandingNameplate-nav"
          aria-label={nav.label}
          {...(line === undefined ? { "data-first": "" } : {})}
        >
          {nav.links.map((l) => (
            <a
              class="LandingNameplate-link"
              href={l.href}
              {...(l.current === true ? { "aria-current": "page" } : {})}
            >
              {l.label}
            </a>
          ))}
        </nav>
      )}
    </div>
  );
}
