/** @jsxImportSource dicranum */
/**
 * The search page's header (#142, boards 26 to 28): a form whose large
 * search box is the header itself, the label above it as the page's one
 * `h1`, the sentence that says how much matched, and the filters, each
 * section with its count. The form is a plain GET to the page's own
 * address, so a result page is a URL that can be shared and every search is
 * a page load; no script.
 *
 * The form is in a `<search>` landmark. The sentence is a status
 * (`role="status"`), as board 26's `aria-live`. What tells a screen reader the new count after a search is the page's
 * title, which the page sets from the same counts (`apps/web`'s search
 * page). Styles: `SearchBox.css`.
 */
import type { JSX } from "dicranum/jsx-runtime";
import { Button } from "../../primitives/Button/Button.tsx";
import { Filters, type FiltersProps } from "../../primitives/Filters/Filters.tsx";

export interface SearchBoxProps {
  /** The field's id, "search-q" unless the page has another search box (the catalog's has). */
  id?: string;
  /** Where the form goes: the search page in the page's language. */
  action: string;
  /** The box's label: "Search headlines, summaries and source names". The page's heading when `heading` is left out. */
  label: string;
  /** The page's head as a newspaper page's: its page number and its name, the first heading. */
  heading?: { page: string; title: string };
  /** The query, as the reader typed it; empty on a page with no search yet. */
  query: string;
  /** The button's text: "Search". */
  button: string;
  /** How much matched, finished text; left out with no query or no result. */
  summary?: string;
  /** One filter per section, each with its count; left out with no result. */
  filters?: FiltersProps;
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
          <Button type="submit" variant="solid">
            {props.button}
          </Button>
        </form>
      </search>
      {props.summary === undefined ? null : (
        <p class="SearchBox-summary" role="status">
          {props.summary}
        </p>
      )}
      {props.filters === undefined ? null : <Filters {...props.filters} />}
    </div>
  );
}
