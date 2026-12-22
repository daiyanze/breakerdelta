/** @jsxImportSource preact */
/**
 * "Read next" at the end of the topic page (owner, 2026-12-22;
 * `design/system/components/NextWaves`): other waves, each as a story
 * on the front page is: its number, its small area chart, its headline and
 * one short line. The charts share one scale, so they compare. The whole
 * item is the link. Styles: `NextWaves.css`.
 */
import type { VNode } from "preact";
import { type AreaBox, area } from "../Mosaic/area.ts";

export interface NextWave {
  href: string;
  /** The headline, in its own language. */
  title: { text: string; lang: string };
  height: number;
  /** Its heights over the last day, oldest first; left out when not known: no chart. */
  trend?: readonly number[];
  /** One short line, "4 sources, up 18%"; left out when not known. */
  meta?: string;
}

export interface NextWavesProps {
  /** The heading's id. */
  id: string;
  /** "Read next". */
  title: string;
  waves: readonly NextWave[];
  /** Heights in a whole day's trend, as on the front page. */
  points: number;
}

const BOX: AreaBox = { width: 104, height: 34 };

export function NextWaves(props: NextWavesProps): VNode {
  const { waves, points } = props;
  const max = Math.max(0, ...waves.flatMap((w) => w.trend ?? []));
  return (
    <section class="NextWaves" aria-labelledby={props.id}>
      <h2 class="NextWaves-name" id={props.id}>
        {props.title}
      </h2>
      <ul class="NextWaves-list">
        {waves.map((w) => {
          const drawn = area(w.trend ?? [], { max, points, box: BOX });
          return (
            <li key={w.href} class="NextWaves-wave">
              <p class="NextWaves-figures">
                <span class="NextWaves-number">{Math.round(w.height)}</span>
                {drawn === null ? null : (
                  <svg
                    class="NextWaves-area"
                    viewBox={`0 0 ${drawn.width} ${drawn.height}`}
                    aria-hidden="true"
                  >
                    <path d={drawn.d} />
                  </svg>
                )}
              </p>
              <h3 class="NextWaves-title">
                <a class="NextWaves-link" href={w.href} lang={w.title.lang}>
                  {w.title.text}
                </a>
              </h3>
              {w.meta === undefined ? null : <p class="NextWaves-meta">{w.meta}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
