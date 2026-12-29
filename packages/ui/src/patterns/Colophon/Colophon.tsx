/** @jsxImportSource dicranum */
/**
 * The colophon: the strip a newspaper page closes with, over the footer.
 * See `SPEC.md` (owner's prototype, 2026-12-28).
 */
import type { JSX } from "dicranum/jsx-runtime";

export interface ColophonProps {
  /** The paper's name and the line that says what it is. */
  brand: { name: string; line: string };
  /** The index: every page of the paper with its page number, in the navigation's order. */
  index: { title: string; pages: readonly { href: string; label: string; page: string }[] };
  /** The edition: its date, then its lines (its time, its count). None on a site with no edition yet. */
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
