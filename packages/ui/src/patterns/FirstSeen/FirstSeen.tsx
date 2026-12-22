/** @jsxImportSource preact */
/**
 * "Who had it first" on the topic page (owner, 2026-12-22;
 * `design/system/components/FirstSeen`): one row a source, in the order they
 * reported the story, each with its time, its name, its own first headline
 * and how many reports it has; between them, on the wave's water, the moment
 * it became a wave. Every other report is behind a `<details>`, so it opens
 * without JavaScript. The whole row is the link to the original; a report
 * with no address a page may link to is the same row without one. Styles:
 * `FirstSeen.css`.
 */
import type { VNode } from "preact";

export interface FirstSeenRow {
  /** The echo's id. */
  id: string;
  /** Its instant, ISO 8601, and how the page writes it: "17:05" after a row of the same day. */
  at: string;
  time: string;
  source: string;
  /** The headline as the source published it, in its own language. */
  title: { text: string; lang: string };
  /** The report's own address; left out when it is not one to link to. */
  href?: string;
  /** "9 reports"; the rows behind the button have none. */
  count?: string;
}

export interface FirstSeenProps {
  /** The heading's id. */
  id: string;
  /** "Who had it first". */
  title: string;
  /** Oldest first. */
  rows: readonly FirstSeenRow[];
  /** When it became a wave, in the rows' order: before the row at `before` (their number: after them all). */
  wave?: { before: number; at: string; lead: string; text?: string };
  /** The reports not in the rows, oldest first, and the button's two texts; left out when there is none. */
  rest?: { rows: readonly FirstSeenRow[]; all: string; fewer: string };
  /** Starts with the rest open, for the catalog; pages leave it out. */
  open?: boolean;
}

const item = (row: FirstSeenRow) => (
  <li key={row.id} class="FirstSeen-row">
    <time class="FirstSeen-time" dateTime={row.at}>
      {row.time}
    </time>
    <span class="FirstSeen-source">{row.source}</span>
    {row.href === undefined ? (
      <span class="FirstSeen-title" lang={row.title.lang}>
        {row.title.text}
      </span>
    ) : (
      <a class="FirstSeen-title FirstSeen-link" href={row.href} lang={row.title.lang}>
        {row.title.text}
      </a>
    )}
    {row.count === undefined ? null : <span class="FirstSeen-count">{row.count}</span>}
  </li>
);

export function FirstSeen(props: FirstSeenProps): VNode {
  const { rows, wave, rest } = props;
  const became =
    wave === undefined ? null : (
      <li key="wave" class="FirstSeen-wave">
        <strong>
          <time dateTime={wave.at}>{wave.lead}</time>
        </strong>
        {wave.text === undefined ? null : <span>{wave.text}</span>}
      </li>
    );
  const at = wave?.before ?? 0;
  return (
    <section class="FirstSeen" aria-labelledby={props.id}>
      <h2 class="FirstSeen-name" id={props.id}>
        {props.title}
      </h2>
      <ol class="FirstSeen-rows">
        {rows.slice(0, at).map(item)}
        {became}
        {rows.slice(at).map(item)}
      </ol>
      {rest === undefined ? null : (
        <details class="FirstSeen-rest" open={props.open === true}>
          <summary class="FirstSeen-all">
            <span class="FirstSeen-more">{rest.all}</span>
            <span class="FirstSeen-fewer">{rest.fewer}</span>
          </summary>
          <ol class="FirstSeen-rows">{rest.rows.map(item)}</ol>
        </details>
      )}
    </section>
  );
}
