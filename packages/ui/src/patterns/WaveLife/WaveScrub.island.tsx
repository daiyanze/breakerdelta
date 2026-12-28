/** @jsxImportSource dicra */
/**
 * A wave's height over time as one body of water, with a mark on it that the
 * reader moves (owner, 2026-12-22): under the curve, on the same water, the
 * height at the mark, when that was, one line on what was known then and the
 * latest echo collected by then. A
 * finger or a pressed mouse drags the mark, a mouse over the water moves it,
 * and the arrow keys move it by one scan through a range input that is there
 * for the keyboard and for a screen reader. The numbers stand under the
 * curve, never on it, so they are readable whatever its shape.
 *
 * Until it runs, and with scripting off, it is the same drawing with the mark
 * where it starts; the input and the hint then do not show. It imports
 * `island.ts` and `life.ts` directly, so the renderer never reaches its
 * bundle.
 */
import { computed, signal } from "dicra";
import { island } from "../../runtime/island.ts";
import { HEIGHT, nearest, WIDTH } from "./life.ts";

export interface WaveScrubProps {
  /** The water's path, in `life.ts`'s units. */
  d: string;
  /** Its surface alone; "" for level water. */
  line: string;
  /** One entry a point, oldest first: its place in the plot, its height, its time in words. */
  xs: readonly number[];
  ys: readonly number[];
  heights: readonly number[];
  times: readonly string[];
  /** The line on what was known, from the point at `from` to the next entry's; "" for none. */
  says: readonly { from: number; text: string }[];
  /** The title of the latest echo collected, from the point at `from` to the next entry's. */
  found: readonly { from: number; text: string; lang: string }[];
  /** The point the mark starts at. */
  start: number;
  /** The drawing in one sentence, for a screen reader. */
  summary: string;
  /** The range input's name. */
  label: string;
  /** "Drag to see each scan". */
  hint: string;
}

function WaveScrub(props: WaveScrubProps) {
  const { xs, ys, start } = props;
  const at = signal(start);
  const show = (i: number) => {
    at.value = i;
  };
  let plot: SVGSVGElement | null = null;
  const said = computed(
    () => props.says.filter((s) => s.from <= at.value).at(-1)?.text || undefined,
  );
  const found = computed(() => props.found.filter((f) => f.from <= at.value).at(-1));
  const height = () => Math.round(props.heights[at.value] ?? 0);
  const time = () => props.times[at.value] ?? "";
  // Where the mark meets the surface.
  const top = () => `M${xs[at.value] ?? 0},${ys[at.value] ?? 0}`;
  const many = xs.length > 1;

  const pick = (clientX: number) => {
    const box = plot?.getBoundingClientRect();
    if (box === undefined || box.width === 0) return;
    show(nearest(xs, ((clientX - box.left) / box.width) * WIDTH));
  };
  const down = (e: PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pick(e.clientX);
  };
  const move = (e: PointerEvent) => {
    if (e.pointerType === "mouse" || e.buttons > 0) pick(e.clientX);
  };
  // A mouse that leaves gives the mark back; a finger leaves it where it was put.
  const leave = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.buttons === 0) show(start);
  };

  return (
    <div class="WaveScrub" data-still={many ? undefined : true}>
      {many ? (
        <input
          class="WaveScrub-range"
          type="range"
          min={0}
          max={xs.length - 1}
          step={1}
          value={() => at.value}
          aria-label={props.label}
          aria-valuetext={() => [`${height()}`, time(), said.value].filter(Boolean).join(", ")}
          onInput={(e) => show(Number(e.currentTarget.value))}
        />
      ) : null}
      <div
        class="WaveScrub-water"
        {...(many ? { onPointerDown: down, onPointerMove: move, onPointerLeave: leave } : {})}
      >
        <svg
          ref={(el) => {
            plot = el;
          }}
          class="WaveScrub-plot"
          role="img"
          aria-label={props.summary}
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
        >
          <path class="WaveScrub-area" d={props.d} />
          <path class="WaveScrub-surface" d={props.line} />
          {many ? (
            <>
              <path class="WaveScrub-line" d={() => `${top()}V${HEIGHT}`} />
              <path class="WaveScrub-dot" d={() => `${top()}h0`} />
            </>
          ) : null}
        </svg>
        <div class="WaveScrub-told">
          <data class="WaveScrub-number" value={height}>
            {height}
          </data>
          <p class="WaveScrub-text">
            <span>{time}</span>
            {() => (said.value === undefined ? null : <span>{said.value}</span>)}
            {() =>
              found.value === undefined ? null : (
                <span class="WaveScrub-found" lang={found.value.lang}>
                  {found.value.text}
                </span>
              )
            }
          </p>
        </div>
      </div>
      {many ? <p class="WaveScrub-hint">{props.hint}</p> : null}
    </div>
  );
}

export default island("WaveScrub", WaveScrub);
