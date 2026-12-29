/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";

export interface ColophonProps {
  brand: { name: string; line: string };
  index: { title: string; pages: readonly { href: string; label: string; page: string }[] };
  edition?: { title: string; lines: readonly string[] };
}

export function Colophon(props: ColophonProps): JSX.Element {
  return (
    <div class="Colophon">
      <p class="Colophon-part">
        <b class="Colophon-name">{props.brand.name}</b>
        {props.brand.line}
      </p>
      <nav class="Colophon-part" aria-label={props.index.title}>
        <p class="Colophon-title" aria-hidden="true">
          {props.index.title}
        </p>
        <ol class="Colophon-index">
          {props.index.pages.map((p) => (
            <li class="Colophon-page">
              <a class="Colophon-link" href={p.href}>
                {p.label}
              </a>
              <span class="Colophon-leader" aria-hidden="true" />
              <span>{p.page}</span>
            </li>
          ))}
        </ol>
      </nav>
      {props.edition === undefined ? null : (
        <p class="Colophon-part Colophon-edition">
          <b class="Colophon-name">{props.edition.title}</b>
          {props.edition.lines.map((line) => (
            <span class="Colophon-line">{line}</span>
          ))}
        </p>
      )}
    </div>
  );
}
