/** @jsxImportSource dicranum */
/**
 * A wave's small area chart that tells what is under it (owner,
 * 2026-12-22): with a mouse over it, or after a tap or Enter, a mark stands
 * at the hour under the pointer, and below the chart are the height then,
 * the time, and the latest echoes collected by then, each a link to its
 * source. The echoes come from the site's public API the first time the
 * chart is opened, so a page of charts carries none of them. The arrow keys
 * move the mark by one run; Escape, a click elsewhere and a mouse that
 * leaves close it.
 *
 * Until it runs, and with scripting off, it is the drawing alone. When the
 * echoes cannot be read, the height is still told. It imports `island.ts`
 * and pure files only, so the renderer never reaches its bundle.
 */
import { computed, effect, listen, onCleanup, signal } from "dicranum";
import { island } from "../../runtime/island.ts";
import { AreaChart } from "./AreaChart.tsx";
import type { Area } from "./area.ts";
import { PEEK_ECHOES, type PeekHour, peekHours, topicOf } from "./peek.ts";

export interface WavePeekProps {
  /** The chart, from `area.ts`. */
  drawn: Area;
  /** The heights, oldest first: the last points of the chart, one each. */
  heights: readonly number[];
  /** The instant of the last height's run, ISO 8601. */
  until: string;
  /** The wave's address in the site's API. */
  api: string;
  /** The button's name, with the wave's: "Echoes in this wave: …". */
  label: string;
  /** The line for the echoes not named; `{count}` is how many. */
  more: string;
  lang: string;
  timeZone: string;
}

/** A mouse that only passes over opens nothing and asks for nothing. */
const REST_MS = 120;

function WavePeek(props: WavePeekProps) {
  const { drawn, heights } = props;
  const last = heights.length - 1;
  const open = signal(false);
  const at = signal(last);
  const hours = signal<readonly PeekHour[] | null>(null);
  let box: HTMLDivElement | null = null;
  let plot: SVGSVGElement | null = null;
  let asked = false;
  let rest: ReturnType<typeof setTimeout> | undefined;

  const show = () => {
    clearTimeout(rest);
    open.value = true;
    if (asked) return;
    asked = true;
    fetch(props.api)
      .then((r) => (r.ok ? r.json() : null))
      .then((answer) => {
        const topic = topicOf(answer);
        if (topic !== null) hours.value = peekHours(topic, heights.length, Date.parse(props.until));
      })
      .catch(() => {
        // Asked again the next time it opens.
        asked = false;
      });
  };
  const close = () => {
    clearTimeout(rest);
    open.value = false;
    at.value = last;
  };

  onCleanup(() => clearTimeout(rest));
  effect(() => {
    if (!open.value) return;
    const outside = (e: Event) => {
      if (!box?.contains(e.target as Node)) close();
    };
    listen(document, "pointerdown", outside);
    listen(document, "focusin", outside);
  });

  // A young wave's chart begins at 0, before its first height.
  const before = drawn.points.length - heights.length;
  const pick = (clientX: number) => {
    const r = plot?.getBoundingClientRect();
    if (r === undefined || r.width === 0) return;
    const share = (clientX - r.left) / r.width;
    const point = Math.round(share * (drawn.points.length - 1)) - before;
    at.value = Math.min(Math.max(point, 0), last);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") return close();
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (step === 0) return;
    e.preventDefault();
    show();
    at.value = Math.min(Math.max(at.peek() + step, 0), last);
  };

  // The API may know fewer runs than the page does: both end at the same one.
  const hour = computed(() => {
    const known = hours.value;
    return known?.[at.value - (heights.length - known.length)];
  });
  return (
    <div
      ref={(el) => {
        box = el;
      }}
      class="WavePeek"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") rest = setTimeout(show, REST_MS);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") close();
      }}
    >
      <button
        type="button"
        class="WavePeek-chart"
        aria-expanded={() => open.value}
        aria-label={props.label}
        onPointerMove={(e) => pick(e.clientX)}
        onClick={(e) => {
          // A key's click has no place: the mark stays.
          if (e.detail > 0) pick(e.clientX);
          show();
        }}
        onKeyDown={key}
      >
        <AreaChart
          drawn={drawn}
          plot={(el) => {
            plot = el;
          }}
          mark={() => (open.value ? at.value + before : undefined)}
        />
      </button>
      {() =>
        open.value ? (
          <div class="WavePeek-panel" lang={props.lang}>
            <p class="WavePeek-when" aria-live="polite">
              <strong class="WavePeek-height">{() => Math.round(heights[at.value] ?? 0)}</strong>
              {() =>
                hour.value === undefined ? null : (
                  <time datetime={new Date(hour.value.at).toISOString()}>
                    {new Intl.DateTimeFormat(props.lang, {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                      hourCycle: "h23",
                      timeZone: props.timeZone,
                    }).format(hour.value.at)}
                  </time>
                )
              }
            </p>
            {() => {
              const all = hour.value?.echoes ?? [];
              const echoes = all.slice(0, PEEK_ECHOES);
              const more = all.length - echoes.length;
              return (
                <>
                  {echoes.length === 0 ? null : (
                    <ul class="WavePeek-echoes">
                      {echoes.map((echo) => (
                        <li>
                          <a class="WavePeek-echo" href={echo.href}>
                            <span class="WavePeek-title" lang={echo.lang}>
                              {echo.title}
                            </span>
                            <span class="WavePeek-source">{echo.source}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                  {more <= 0 ? null : (
                    <p class="WavePeek-more">{props.more.replace("{count}", String(more))}</p>
                  )}
                </>
              );
            }}
          </div>
        ) : null
      }
    </div>
  );
}

export default island("WavePeek", WavePeek);
