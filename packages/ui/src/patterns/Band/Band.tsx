/** @jsxImportSource dicranum */
import type { Child, JSX } from "dicranum/jsx-runtime";

export interface BandProps {
  id: string;
  anchor?: string;
  name: string;
  note?: string;
  rail?: Child;
  link?: { href: string; text: string };
  children?: Child;
}

export function Band(props: BandProps): JSX.Element {
  const headingId = `band-${props.id}`;
  const { link } = props;
  return (
    <section
      class="Band"
      id={props.anchor}
      aria-labelledby={headingId}
      {...(link === undefined ? {} : { "data-link": "" })}
    >
      <div class="Band-rail">
        <h2 id={headingId} class="Band-name">
          {props.name}
        </h2>
        {props.note === undefined ? null : <p class="Band-note">{props.note}</p>}
        {props.rail}
      </div>
      <div class="Band-body">{props.children}</div>
      {link === undefined ? null : (
        <a class="Band-link" href={link.href}>
          {link.text}
        </a>
      )}
    </section>
  );
}
