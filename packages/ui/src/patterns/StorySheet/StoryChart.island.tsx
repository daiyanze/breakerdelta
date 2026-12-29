/** @jsxImportSource dicranum */
import { signal } from "dicranum";
import { island } from "../../runtime/island.ts";
import { BOX, chartPaths, pointAt, xOf } from "./chart.ts";

export interface StoryChartProps {
  heights: readonly number[];
  echoes: readonly number[];
  times?: readonly string[];
  label?: string;
  told?: string;
}

function StoryChart(props: StoryChartProps) {
  const { heights, echoes, times, told } = props;
  if (heights.length < 2) return null;
  const drawn = chartPaths(heights);
  const live = times !== undefined && times.length === heights.length && told !== undefined;
  const at = signal<number | null>(null);
  let plot: SVGSVGElement | null = null;
  const pick = (clientX: number) => {
    const r = plot?.getBoundingClientRect();
    if (r === undefined || r.width === 0) return;
    at.value = pointAt((clientX - r.left) / r.width, heights.length);
  };
  const key = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      at.value = null;
      return;
    }
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const from = at.peek() ?? heights.length - 1;
    at.value = Math.min(Math.max(from + step, 0), heights.length - 1);
  };
  const svg = (
    <svg
      ref={(el) => {
        plot = el;
      }}
      class="StorySheet-chart"
      viewBox={`0 0 ${BOX.width} ${BOX.height + BOX.bars}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path class="StorySheet-chart-fill" d={drawn.area} />
      <path class="StorySheet-chart-line" d={drawn.line} />
      {echoes.map((share) => (
        <rect
          class="StorySheet-chart-echo"
          x={Math.round(Math.min(Math.max(share, 0), 1) * (BOX.width - 2) * 10) / 10}
          y={BOX.height + 4}
          width={2}
          height={BOX.bars - 4}
        />
      ))}
      {() =>
        at.value === null ? null : (
          <line
            class="StorySheet-chart-mark"
            x1={xOf(at.value, heights.length)}
            x2={xOf(at.value, heights.length)}
            y1={0}
            y2={BOX.height}
          />
        )
      }
    </svg>
  );
  if (!live) return svg;
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys move the mark, as on the small charts.
    // biome-ignore lint/a11y/useSemanticElements: a chart with a line under it is not a set of form fields.
    <div
      class="StorySheet-plot"
      role="group"
      aria-label={props.label}
      tabindex={0}
      onPointerMove={(e) => pick(e.clientX)}
      onPointerDown={(e) => pick(e.clientX)}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") at.value = null;
      }}
      onKeyDown={key}
      onBlur={() => {
        at.value = null;
      }}
    >
      {svg}
      <p class="StorySheet-told" aria-live="polite">
        {() => {
          const point = at.value;
          if (point === null) return "";
          return told
            .replace("{height}", String(Math.round(heights[point] ?? 0)))
            .replace("{time}", times[point] ?? "");
        }}
      </p>
    </div>
  );
}

export default island("StoryChart", StoryChart);
