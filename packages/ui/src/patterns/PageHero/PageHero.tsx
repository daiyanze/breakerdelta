/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";

export interface PageHeroProps {
  title: string;
  text: string;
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
