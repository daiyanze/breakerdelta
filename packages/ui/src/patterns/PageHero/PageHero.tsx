/** @jsxImportSource dicranum */
/**
 * The page header of the list pages (#133;
 * `design/system/components/PageHero`, boards 11 to 16): a large title, a
 * paragraph of explanation and, where the page has them, a row of filters.
 * Each filter is a link to its own URL that the page passes in ready; the
 * header builds no URL and runs no script. Styles: `PageHero.css`.
 */
import type { JSX } from "dicranum/jsx-runtime";
import { Filters, type FiltersProps } from "../../primitives/Filters/Filters.tsx";

export interface PageHeroProps {
  /** The page's heading, its one `h1`: a sentence or a question. */
  title: string;
  /** The explanation beside it. */
  text: string;
  /** The filters under both; left out on a page that has none (boards 15 and 16). */
  filters?: FiltersProps;
  /** 2 for a second part of a page that has its `h1` already (the sources on the data page). */
  level?: 2;
}

export function PageHero(props: PageHeroProps): JSX.Element {
  return (
    <div class="PageHero">
      <div class="PageHero-head">
        {props.level === 2 ? (
          <h2 class="PageHero-title">{props.title}</h2>
        ) : (
          <h1 class="PageHero-title">{props.title}</h1>
        )}
        <p class="PageHero-text">{props.text}</p>
      </div>
      {props.filters === undefined ? null : <Filters {...props.filters} />}
    </div>
  );
}
