/** @jsxImportSource dicranum */
/**
 * The page header of the list pages (#133;
 * `design/system/components/PageHero`, boards 11 to 16): a large title and a
 * paragraph of explanation. Styles: `PageHero.css`.
 */
import type { JSX } from "dicranum/jsx-runtime";

export interface PageHeroProps {
  /** The page's heading, its one `h1`: a sentence or a question. */
  title: string;
  /** The explanation beside it. */
  text: string;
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
    </div>
  );
}
