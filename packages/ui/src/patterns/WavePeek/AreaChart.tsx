/** @jsxImportSource preact */
/**
 * A wave's small area chart (owner, 2026-12-22): pale water under one blue
 * line, `--wave-peek-area` high and as wide as its own proportions. The
 * number beside it says the same, so it is hidden from a screen reader.
 * Shared by `WavePeek` and the blocks whose charts only show.
 */
import type { Ref, VNode } from "preact";
import type { Area } from "../Mosaic/area.ts";

export interface AreaChartProps {
  drawn: Area;
  /** The index of the point the mark stands at; left out, there is no mark. */
  mark?: number;
  plot?: Ref<SVGSVGElement>;
}

export function AreaChart({ drawn, mark, plot }: AreaChartProps): VNode {
  const at = mark === undefined ? undefined : drawn.points[mark];
  return (
    <svg
      {...(plot === undefined ? {} : { ref: plot })}
      class="WavePeek-area"
      viewBox={`0 0 ${drawn.width} ${drawn.height}`}
      aria-hidden="true"
    >
      <path class="WavePeek-water" d={drawn.d} />
      <path class="WavePeek-line" d={drawn.line} />
      {at === undefined ? null : (
        <path class="WavePeek-mark" d={`M${at.x},${at.y}V${drawn.height}`} />
      )}
    </svg>
  );
}
