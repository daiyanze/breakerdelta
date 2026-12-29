/** @jsxImportSource dicranum */
import type { Child, JSX } from "dicranum/jsx-runtime";
import { Mascot } from "../Mascot/Mascot.tsx";
import { MastheadMark } from "../Masthead/Masthead.tsx";

const LETTERED = "Breaker Delta";

export interface LandingNameplateLink {
  href: string;
  label: string;
  current?: boolean;
}

export interface LandingNameplateProps {
  home: string;
  name: string;
  heading?: boolean;
  mascots?: boolean;
  dateline?: {
    edition: string;
    month: string;
    day: string;
    date: string;
    dateTime: string;
    note: string;
    pager?: { previous: { label: string; href?: string }; next: { label: string; href?: string } };
    picker?: {
      label: string;
      items: readonly { label: string; href: string; current?: boolean }[];
    };
  };
  nav?: { label: string; links: readonly LandingNameplateLink[] };
  children?: Child;
}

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
