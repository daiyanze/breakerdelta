/** @jsxImportSource preact */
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
import { useEffect, useRef, useState } from "preact/hooks";
import { island } from "../../runtime/island.ts";
import type { Area } from "../Mosaic/area.ts";
import { AreaChart } from "./AreaChart.tsx";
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
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(last);
  const [hours, setHours] = useState<readonly PeekHour[] | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const plot = useRef<SVGSVGElement>(null);
  const asked = useRef(false);
  const rest = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = () => {
    clearTimeout(rest.current);
    setOpen(true);
    if (asked.current) return;
    asked.current = true;
    fetch(props.api)
      .then((r) => (r.ok ? r.json() : null))
      .then((answer) => {
        const topic = topicOf(answer);
        if (topic !== null) setHours(peekHours(topic, heights.length, Date.parse(props.until)));
      })
      .catch(() => {
        // Asked again the next time it opens.
        asked.current = false;
      });
  };
  const close = () => {
    clearTimeout(rest.current);
    setOpen(false);
    setAt(last);
  };

  useEffect(() => () => clearTimeout(rest.current), []);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => {
      if (!box.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);

  // A young wave's chart begins at 0, before its first height.
  const before = drawn.points.length - heights.length;
  const pick = (clientX: number) => {
    const r = plot.current?.getBoundingClientRect();
    if (r === undefined || r.width === 0) return;
    const share = (clientX - r.left) / r.width;
    const point = Math.round(share * (drawn.points.length - 1)) - before;
    setAt(Math.min(Math.max(point, 0), last));
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") return close();
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (step === 0) return;
    e.preventDefault();
    show();
    setAt((i) => Math.min(Math.max(i + step, 0), last));
  };

  // The API may know fewer runs than the page does: both end at the same one.
  const hour = hours?.[at - (heights.length - hours.length)];
  const echoes = hour?.echoes.slice(0, PEEK_ECHOES) ?? [];
  const more = (hour?.echoes.length ?? 0) - echoes.length;
  return (
    <div
      ref={box}
      class="WavePeek"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") rest.current = setTimeout(show, REST_MS);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") close();
      }}
    >
      <button
        type="button"
        class="WavePeek-chart"
        aria-expanded={open}
        aria-label={props.label}
        onPointerMove={(e) => pick(e.clientX)}
        onClick={(e) => {
          // A key's click has no place: the mark stays.
          if (e.detail > 0) pick(e.clientX);
          show();
        }}
        onKeyDown={key}
      >
        <AreaChart drawn={drawn} plot={plot} {...(open ? { mark: at + before } : {})} />
      </button>
      {open ? (
        <div class="WavePeek-panel" lang={props.lang}>
          <p class="WavePeek-when" aria-live="polite">
            <strong class="WavePeek-height">{Math.round(heights[at] ?? 0)}</strong>
            {hour === undefined ? null : (
              <time dateTime={new Date(hour.at).toISOString()}>
                {new Intl.DateTimeFormat(props.lang, {
                  month: "short",
                  day: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                  hourCycle: "h23",
                  timeZone: props.timeZone,
                }).format(hour.at)}
              </time>
            )}
          </p>
          {echoes.length === 0 ? null : (
            <ul class="WavePeek-echoes">
              {echoes.map((echo) => (
                <li key={echo.id}>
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
        </div>
      ) : null}
    </div>
  );
}

export default island("WavePeek", WavePeek);
