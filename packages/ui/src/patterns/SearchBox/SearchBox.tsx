/** @jsxImportSource dicranum */
import { Button, type LinkTab, LinkTabs } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";

export interface SearchBoxProps {
  id?: string;
  action: string;
  label: string;
  heading?: { page: string; title: string };
  query: string;
  button: string;
  summary?: string;
  filters?: { label: string; now: string; items: readonly LinkTab[] };
}

export function SearchBox(props: SearchBoxProps): JSX.Element {
  const field = props.id ?? "search-q";
  return (
    <div class="SearchBox">
      {props.heading === undefined ? null : (
        <header class="SearchBox-head">
          <span class="SearchBox-head-note">{props.heading.page}</span>
          <h1 class="SearchBox-head-title">{props.heading.title}</h1>
          <span class="SearchBox-head-note" />
        </header>
      )}
      <search class="SearchBox-search">
        <form class="SearchBox-form" action={props.action} method="get">
          {props.heading === undefined ? (
            <h1 class="SearchBox-label">
              <label for={field}>{props.label}</label>
            </h1>
          ) : (
            <label class="SearchBox-label" for={field}>
              {props.label}
            </label>
          )}
          <input
            id={field}
            class="SearchBox-field"
            type="search"
            name="q"
            value={props.query}
            autocomplete="off"
          />
          <Button type="submit" kind="main">
            {props.button}
          </Button>
        </form>
      </search>
      {props.summary === undefined ? null : (
        <p class="SearchBox-summary" role="status">
          {props.summary}
        </p>
      )}
      {props.filters === undefined ? null : <LinkTabs kind="group" {...props.filters} />}
    </div>
  );
}
