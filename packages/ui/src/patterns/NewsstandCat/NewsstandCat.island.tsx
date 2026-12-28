/** @jsxImportSource dicra */
/**
 * Delta the cat on the newsstand's roof (#118, boards 01 and 02,
 * `design/system/components/Newsstand`): lying with its paws tucked in and
 * its eyes shut, the tail flicking every 7 seconds. One click: the eyes half
 * open and the tail wags. A double click: it stands, jumps behind the stand,
 * and after 5 seconds jumps back and lies down. The drawings are the Mascot's
 * own poses (`napping`, `half-awake`, `standing`); only one shows at a time
 * (`NewsstandCat.css`), and what lies below the roof line is cut off.
 *
 * Decoration: hidden from assistive technology, not focusable, nothing a
 * keyboard can reach, and nothing in it or behind it but the drawing. The
 * clicks are the mouse's and the finger's alone and change nothing but the
 * drawing.
 *
 * With motion reduced it does not move: the stylesheet shows the sleeping
 * cat whatever the state, without its flick, and the clicks are ignored.
 * With JavaScript off it is the same markup, lying, its tail flicking (CSS).
 *
 * The click on the way to a double click is not held back: the browser sends
 * click, click, dblclick, so a double click first wakes the cat (half-open
 * eyes for the moment between the two presses) and then makes it stand. The
 * board does the same (its `onClick` and `onDoubleClick` both act), and a cat
 * that wakes before it stands is what the design draws. Holding the click
 * back would make every single click wait for the double-click time.
 *
 * It imports `island.ts` and `supplement.ts` directly, so the renderer and
 * the rest of the tokens never reach its bundle.
 */
import { onCleanup, signal } from "dicra";
import { island } from "../../runtime/island.ts";
import { NEWSSTAND_CAT } from "../../tokens/supplement.ts";
import { Mascot } from "../Mascot/Mascot.tsx";

/** Lying asleep, lying awake, gone behind the stand, coming back. */
export type CatState = "asleep" | "awake" | "away" | "back";
/** What can happen to it: a click, a double click, its own timer running out. */
export type CatEvent = "click" | "dblclick" | "timer";

/** The state after `event`. A click while it is away or coming back does nothing. */
export function nextState(state: CatState, event: CatEvent): CatState {
  if (event === "timer") return state === "away" ? "back" : "asleep";
  if (state === "away" || state === "back") return state;
  return event === "click" ? "awake" : "away";
}

const ms = (seconds: string) => Number.parseFloat(seconds) * 1000;

/**
 * How long each state lasts before its timer, in milliseconds; asleep lasts.
 * `away` counts from the double click, so the cat is back 5 seconds after it.
 */
export const CAT_TIMES: Readonly<Record<CatState, number | null>> = {
  asleep: null,
  awake: ms(NEWSSTAND_CAT.awake),
  away: ms(NEWSSTAND_CAT.hidden),
  back: ms(NEWSSTAND_CAT.back),
};

/** Whether the reader asked for less motion; no window, no motion. */
function reduced(): boolean {
  return (
    typeof window === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function NewsstandCat(_: Record<string, never>) {
  const state = signal<CatState>("asleep");
  // A state's time counts from the click itself.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const go = (next: CatState) => {
    clearTimeout(timer);
    timer = undefined;
    state.value = next;
    const wait = CAT_TIMES[next];
    if (wait !== null) timer = setTimeout(() => go(nextState(state.peek(), "timer")), wait);
  };
  const on = (event: CatEvent) => () => {
    if (reduced()) return;
    const next = nextState(state.peek(), event);
    // A click that changes nothing (away, coming back) leaves its timer alone;
    // another click while awake starts the time awake again.
    if (next !== state.peek() || next === "awake") go(next);
  };
  onCleanup(() => clearTimeout(timer));
  return (
    <span
      class="NewsstandCat"
      data-state={() => state.value}
      aria-hidden="true"
      onClick={on("click")}
      onDblclick={on("dblclick")}
    >
      <span class="NewsstandCat-body">
        <span class="NewsstandCat-pose NewsstandCat-asleep">
          <Mascot mascot="delta" pose="napping" />
        </span>
        <span class="NewsstandCat-pose NewsstandCat-awake">
          <Mascot mascot="delta" pose="half-awake" />
        </span>
        <span class="NewsstandCat-pose NewsstandCat-standing">
          <Mascot mascot="delta" pose="standing" />
        </span>
      </span>
    </span>
  );
}

export default island("NewsstandCat", NewsstandCat);
