/** @jsxImportSource dicranum */
import { computed, effect, listen, onCleanup, signal } from "dicranum";
import { island } from "../../runtime/island.ts";
import { AreaChart } from "./AreaChart.tsx";
import type { Area } from "./area.ts";
import { PEEK_ECHOES, type PeekHour, peekHours, topicOf } from "./peek.ts";

export interface WavePeekProps {
  drawn: Area;
  heights: readonly number[];
  until: string;
  api: string;
  label: string;
  more: string;
  lang: string;
  timeZone: string;
}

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
