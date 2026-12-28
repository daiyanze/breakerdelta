/** @jsxImportSource preact */
/**
 * The landing page's nameplate (owner, 2026-12-28; SPEC.md): the name set
 * large and centred as a newspaper's, the round mark before it, Breaker
 * standing on the first "e" and Delta asleep on the "D"; over it the page's
 * tools, under it the dateline. Server-rendered; the tools are the page's
 * own (`LanguageMenu`, `ThemeSwitch`).
 */
import type { ComponentChildren, VNode } from "preact";
import { Mascot } from "../Mascot/Mascot.tsx";
import { MastheadMark } from "../Masthead/Masthead.tsx";

export interface LandingNameplateProps {
  /** The front page in the page's language. */
  home: string;
  /** What the name's link is called: "Breaker Delta". */
  name: string;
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
  };
  /** The language menu and the theme switch. */
  children?: ComponentChildren;
}

export function LandingNameplate(props: LandingNameplateProps): VNode {
  const mascots = props.mascots !== false;
  const line = props.dateline;
  return (
    <div class="LandingNameplate">
      {props.children === undefined ? null : (
        <div class="LandingNameplate-tools">{props.children}</div>
      )}
      <a class="LandingNameplate-home" href={props.home} aria-label={props.name}>
        <MastheadMark />
        {/* The letters are the link's name already; the mascots are decoration. */}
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
      </a>
      {line === undefined ? null : (
        <p class="LandingNameplate-dateline">
          <span class="LandingNameplate-edition">{line.edition}</span>
          <span class="LandingNameplate-when">
            <span class="LandingNameplate-calendar" aria-hidden="true">
              <span class="LandingNameplate-month">{line.month}</span>
              <span class="LandingNameplate-day">{line.day}</span>
            </span>
            <time datetime={line.dateTime}>{line.date}</time>
          </span>
          <span class="LandingNameplate-note">{line.note}</span>
        </p>
      )}
    </div>
  );
}
