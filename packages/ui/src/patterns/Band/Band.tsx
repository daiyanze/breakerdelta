/** @jsxImportSource dicranum */
import type { Child, JSX } from "dicranum/jsx-runtime";

export interface BandProps {
  id: string;
  anchor?: string;
  name: string;
  note?: string;
  rail?: Child;
  art?: Child;
  aside?: Child;
  start?: Child;
  wide?: boolean;
  highlight?: boolean;
  link?: { href: string; text: string };
  children?: Child;
}

export function Band(props: BandProps): JSX.Element {
  const headingId = `band-${props.id}`;
  const front = props.aside !== undefined;
  const { link } = props;
  const heading = (
    <>
      <h2 id={headingId} class="Band-name">
        {props.highlight === true ? <span class="Band-mark">{props.name}</span> : props.name}
      </h2>
      {props.note === undefined ? null : <p class="Band-note">{props.note}</p>}
      {props.rail}
    </>
  );
  return (
    <section
      class="Band"
      id={props.anchor}
      data-variant={front ? "front" : props.wide === true ? "wide" : undefined}
      aria-labelledby={headingId}
      {...(link === undefined ? {} : { "data-link": "" })}
    >
      {props.art === undefined ? (
        <div class="Band-rail">{heading}</div>
      ) : (
        <div class="Band-rail" data-art="">
          <div class="Band-heading">{heading}</div>
          {props.art}
        </div>
      )}
      <div class="Band-body">{props.children}</div>
      {front ? <div class="Band-aside">{props.aside}</div> : null}
      {front && props.start !== undefined ? <div class="Band-start">{props.start}</div> : null}
      {link === undefined ? null : (
        <a class="Band-link" href={link.href}>
          {link.text}
        </a>
      )}
    </section>
  );
}
