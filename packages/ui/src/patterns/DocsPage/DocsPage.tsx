/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { MAIN_ID } from "../../runtime/index.ts";
import { type CopyWords, type TextSection, textBlock } from "../TextPage/TextPage.tsx";
import DocsToc from "./DocsToc.island.tsx";

export interface DocsLink {
  href: string;
  label: string;
  current?: boolean;
}

export interface DocsGroup {
  label: string;
  links: readonly DocsLink[];
}

export interface DocsPageProps {
  title: string;
  summary: string;
  group?: string;
  updated?: { label: string; date: string; text: string };
  sections: readonly TextSection[];
  textLang?: string;
  notice?: string;
  nav: {
    label: string;
    menu: string;
    groups: readonly DocsGroup[];
  };
  cards?: { label: string; items: readonly { href: string; title: string; text: string }[] };
  copy?: CopyWords;
  steps?: string;
  search?: { action: string; label: string; button: string; query?: string };
  results?: { label: string; empty: string; items: readonly DocsResult[] };
  contents: string;
  pager?: {
    label: string;
    prev?: { href: string; label: string; kicker: string };
    next?: { href: string; label: string; kicker: string };
  };
}

export interface DocsResult {
  href: string;
  page: string;
  section?: string;
  text: readonly (string | { mark: string })[];
}

function searchForm(s: NonNullable<DocsPageProps["search"]>, fold: boolean): JSX.Element {
  return (
    <search class={fold ? "DocsPage-search DocsPage-searchFold" : "DocsPage-search"}>
      <form class="DocsPage-searchForm" action={s.action} method="get">
        <span class="DocsPage-searchField fld">
          <input
            type="search"
            name="q"
            value={s.query ?? ""}
            aria-label={s.label}
            placeholder={s.label}
            autocomplete="off"
          />
        </span>
        <Button type="submit" size="small">
          {s.button}
        </Button>
      </form>
    </search>
  );
}

function results(r: NonNullable<DocsPageProps["results"]>): JSX.Element {
  return (
    <section class="DocsPage-section" aria-labelledby="docs-results">
      <h2 id="docs-results" class="DocsPage-heading">
        {r.label}
      </h2>
      {r.items.length === 0 ? (
        <p class="TextPage-text">{r.empty}</p>
      ) : (
        <ol class="DocsPage-results">
          {r.items.map((item) => (
            <li>
              <a class="DocsPage-result" href={item.href}>
                <span class="DocsPage-resultName">
                  {item.page}
                  {item.section === undefined ? null : (
                    <span class="DocsPage-resultSection">{item.section}</span>
                  )}
                </span>
                <span class="DocsPage-resultText">
                  {item.text.map((part) =>
                    typeof part === "string" ? part : <mark>{part.mark}</mark>,
                  )}
                </span>
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function pageList(groups: readonly DocsGroup[]): JSX.Element[] {
  return groups.map((g) => (
    <div class="DocsPage-group">
      <p class="DocsPage-groupName">{g.label}</p>
      <ul class="DocsPage-links">
        {g.links.map((l) => (
          <li>
            <a
              class="DocsPage-link"
              href={l.href}
              {...(l.current === true ? { "aria-current": "page" } : {})}
            >
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  ));
}

const STEP = /^(\d+)[.．、]\s*(.+)$/u;

function contents(sections: readonly TextSection[]): JSX.Element {
  return (
    <ul class="DocsPage-contents">
      {sections.map((s) => (
        <li>
          <a class="DocsPage-entry" href={`#${s.id}`}>
            {s.heading}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function DocsPage(props: DocsPageProps): JSX.Element {
  const { nav, updated, pager } = props;
  const steps = props.sections.flatMap((s) => {
    const m = STEP.exec(s.heading);
    return m === null ? [] : [{ id: s.id, number: m[1] ?? "", name: m[2] ?? "" }];
  });
  return (
    <div class="DocsPage">
      <div class="DocsPage-nav">
        {props.search === undefined ? null : searchForm(props.search, false)}
        <nav aria-label={nav.label}>{pageList(nav.groups)}</nav>
      </div>
      <main class="DocsPage-main" id={MAIN_ID} tabindex={-1}>
        {props.search === undefined ? null : searchForm(props.search, true)}
        <details class="DocsPage-fold DocsPage-navFold">
          <summary class="DocsPage-summary">{nav.menu}</summary>
          <nav aria-label={nav.label}>{pageList(nav.groups)}</nav>
        </details>
        {props.notice === undefined ? null : <p class="DocsPage-notice">{props.notice}</p>}
        <article class="DocsPage-article" {...(props.textLang ? { lang: props.textLang } : {})}>
          <header class="DocsPage-head">
            {props.group === undefined ? null : <p class="DocsPage-kicker">{props.group}</p>}
            <h1 class="DocsPage-title">{props.title}</h1>
            <p class="DocsPage-lead">{props.summary}</p>
            {updated === undefined ? null : (
              <p class="DocsPage-updated">
                {updated.label} <time datetime={updated.date}>{updated.text}</time>
              </p>
            )}
          </header>
          {props.results === undefined ? null : results(props.results)}
          {props.cards === undefined || props.cards.items.length === 0 ? null : (
            <section class="DocsPage-section" aria-labelledby="docs-cards">
              <h2 id="docs-cards" class="DocsPage-heading">
                {props.cards.label}
              </h2>
              <ul class="DocsPage-cards">
                {props.cards.items.map((c) => (
                  <li>
                    <a class="DocsPage-card" href={c.href}>
                      <span class="DocsPage-cardTitle">{c.title}</span>
                      <span class="DocsPage-cardText">{c.text}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {steps.length < 2 || props.steps === undefined ? null : (
            <nav class="DocsPage-steps" aria-label={props.steps}>
              <ol class="DocsPage-stepList">
                {steps.map((st) => (
                  <li>
                    <a class="DocsPage-stepLink" href={`#${st.id}`}>
                      <span class="DocsPage-stepNumber" aria-hidden="true">
                        {st.number}
                      </span>
                      {st.name}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {props.sections.length === 0 ? null : (
            <details class="DocsPage-fold DocsPage-tocFold">
              <summary class="DocsPage-summary">{props.contents}</summary>
              <nav aria-label={props.contents}>{contents(props.sections)}</nav>
            </details>
          )}
          {props.sections.map((s) => (
            <section class="DocsPage-section" aria-labelledby={s.id}>
              <h2 id={s.id} class="DocsPage-heading">
                {s.heading}
              </h2>
              <div class="TextPage-body">{s.body.map((b) => textBlock(b, props.copy))}</div>
            </section>
          ))}
        </article>
        {pager === undefined || (pager.prev === undefined && pager.next === undefined) ? null : (
          <nav class="DocsPage-pager" aria-label={pager.label}>
            {pager.prev === undefined ? null : (
              <a class="DocsPage-step" href={pager.prev.href} rel="prev">
                <span class="DocsPage-stepKicker">{pager.prev.kicker}</span>
                {pager.prev.label}
              </a>
            )}
            {pager.next === undefined ? null : (
              <a class="DocsPage-step" data-next href={pager.next.href} rel="next">
                <span class="DocsPage-stepKicker">{pager.next.kicker}</span>
                {pager.next.label}
              </a>
            )}
          </nav>
        )}
      </main>
      {props.sections.length === 0 ? null : (
        <nav class="DocsPage-toc" aria-label={props.contents}>
          <p class="DocsPage-groupName">{props.contents}</p>
          {contents(props.sections)}
          <DocsToc />
        </nav>
      )}
    </div>
  );
}
