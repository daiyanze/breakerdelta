/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";

export interface SearchNoneProps {
  title: string;
  text: string;
  primary: { href: string; text: string };
  secondary: { href: string; text: string };
}

function Telescope(): JSX.Element {
  const sea = (y: number) => `M0,${y} q15,-7 30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0 t30,0`;
  return (
    <svg class="SearchNone-art" viewBox="0 0 240 150" aria-hidden="true">
      <path class="SearchNone-sea" d={sea(112)} />
      <path class="SearchNone-sea SearchNone-far" d={sea(130)} />
      <g transform="rotate(-14 120 60)">
        <rect class="SearchNone-tube" x="36" y="48" width="64" height="26" />
        <rect class="SearchNone-tube SearchNone-sun" x="100" y="44" width="52" height="34" />
        <rect class="SearchNone-tube" x="152" y="38" width="40" height="46" />
        <path class="SearchNone-rim" d="M192,38 V84" />
        <path class="SearchNone-rim" d="M36,48 V74" />
      </g>
    </svg>
  );
}

export function SearchNone(props: SearchNoneProps): JSX.Element {
  return (
    <section class="SearchNone" aria-labelledby="search-none">
      <div class="SearchNone-rail">
        <Telescope />
      </div>
      <div class="SearchNone-body">
        <h2 id="search-none" class="SearchNone-title">
          {props.title}
        </h2>
        <p class="SearchNone-text">{props.text}</p>
        <p class="SearchNone-ways">
          <Button href={props.primary.href}>{props.primary.text}</Button>
          <a class="SearchNone-link" href={props.secondary.href}>
            {props.secondary.text}
          </a>
        </p>
      </div>
    </section>
  );
}
