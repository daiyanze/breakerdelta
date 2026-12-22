/** @jsxImportSource preact */
/**
 * "The life of a wave" (#126; owner, 2026-12-22, the redesign;
 * `design/system/components/WaveLife`): the wave's height at every scan as
 * one area of water, which the reader drags a mark over (`WaveScrub`, an
 * island). The geometry is `life.ts`.
 *
 * What it shows is also in words, read out and not shown: the list of every
 * moment with its time, and a table of the heights. Styles: `WaveLife.css`.
 */
import type { VNode } from "preact";
import {
  areaPath,
  coord,
  HEIGHT,
  lifeSpan,
  linePath,
  places,
  smooth,
  TOP,
  thin,
  WIDTH,
} from "./life.ts";
import WaveScrub from "./WaveScrub.island.tsx";

/** The wave at one scan. */
export interface LifeStep {
  /** Its instant, ISO 8601. */
  at: string;
  height: number;
  /** When that was: "Nov 13, 21:00". */
  time: string;
  /** One line on what was known then: "4 sources, the latest is Lobsters". */
  says?: string;
  /** The title of the latest echo collected by then. */
  found?: { text: string; lang: string };
}

/** One moment of the wave. Every string is finished text in the page's language. */
export interface LifeEvent {
  /** Its instant, ISO 8601. */
  at: string;
  /** What happened, "high water, 205". */
  what: string;
  /** Its day and time, "Nov 13, 21:00". */
  time: string;
}

export interface WaveLifeProps {
  /** The heading's id. */
  id: string;
  /** The section's name, read out. */
  name: string;
  /** The wave at each run, oldest first. */
  points: readonly LifeStep[];
  /** The instant the mark starts at: the last scan, or a flat wave's peak. */
  start: string;
  /** The wave is over: its water is pale. */
  flat: boolean;
  /** Its moments, oldest first. */
  events: readonly LifeEvent[];
  /** The plot's summary for a screen reader. */
  summary: string;
  /** The name of the control that moves the mark. */
  label: string;
  /** The line under the water: how to move it. */
  hint: string;
  /** The heights as a table, read out. */
  table: {
    caption: string;
    head: readonly string[];
    rows: readonly (readonly string[])[];
  };
}

export function WaveLife(props: WaveLifeProps): VNode {
  const steps = props.points.map((p) => ({ ...p, at: Date.parse(p.at) }));
  // Two at one instant are one, the later; the start is always among the ones drawn.
  const start = Date.parse(props.start);
  const once = steps.filter((p, i) => steps[i + 1]?.at !== p.at);
  const few = new Set(thin(once));
  const drawn = once.filter((p) => few.has(p) || p.at === start);
  const level = smooth(drawn.map((p) => p.height));
  const line = places(
    drawn.map((p, i) => ({ at: p.at, height: level[i] ?? p.height })),
    lifeSpan(drawn.map((p) => p.at)),
  );
  // Each line once, from the point it begins at; "" where nothing is said again.
  const saidAt = (i: number) => drawn[i]?.says ?? "";
  const says = drawn.flatMap((_, from) =>
    saidAt(from) === saidAt(from - 1) ? [] : [{ from, text: saidAt(from) }],
  );
  const found = drawn.flatMap((p, from) =>
    p.found === undefined || p.found.text === drawn[from - 1]?.found?.text
      ? []
      : [{ from, ...p.found }],
  );
  const mark = drawn.findIndex((p) => p.at === start);
  return (
    <section class="WaveLife" aria-labelledby={props.id} data-flat={props.flat || undefined}>
      <h2 class="WaveLife-name" id={props.id}>
        {props.name}
      </h2>
      <WaveScrub
        // One scan has no line: its water is level.
        d={areaPath(line) || `M0,${TOP}H${WIDTH}V${HEIGHT}H0Z`}
        line={linePath(line)}
        xs={line.map((p) => coord(p.x))}
        ys={line.map((p) => coord(p.y))}
        heights={drawn.map((p) => Math.round(p.height))}
        times={drawn.map((p) => p.time)}
        says={says}
        found={found}
        start={mark < 0 ? Math.max(drawn.length - 1, 0) : mark}
        summary={props.summary}
        label={props.label}
        hint={props.hint}
      />
      <div class="WaveLife-words">
        {props.events.length === 0 ? null : (
          <ol>
            {props.events.map((e, i) => (
              <li key={`${e.at}-${i}`}>
                <time dateTime={e.at}>{e.time}</time> {e.what}
              </li>
            ))}
          </ol>
        )}
        <table>
          <caption>{props.table.caption}</caption>
          <thead>
            <tr>
              {props.table.head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {props.table.rows.map(([first, ...cells], i) => (
              <tr key={`row-${i}`}>
                <th scope="row">{first}</th>
                {cells.map((c, k) => (
                  <td key={`cell-${k}`}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
