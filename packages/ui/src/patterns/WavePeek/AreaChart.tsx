/** @jsxImportSource dicranum */
/**
 * A wave's small area chart (owner, 2026-12-22): pale water under one blue
 * line, `--wave-peek-area` high and as wide as its own proportions. The
 * number beside it says the same, so it is hidden from a screen reader.
 * Shared by `WavePeek` and the blocks whose charts only show.
 */
import type { JSX } from "dicranum/jsx-runtime";
import type { Area } from "./area.ts";

export interface AreaChartProps {
  drawn: Area;
  /** The index of the point the mark stands at, undefined while there is no mark; left out, there never is one. */
  mark?: () => number | undefined;
  plot?: (svg: SVGSVGElement) => void;
}

export function AreaChart({ drawn, mark, plot }: AreaChartProps): JSX.Element {
  return (
    <svg
      {...(plot === undefined ? {} : { ref: plot })}
      class="WavePeek-area"
      viewBox={`0 0 ${drawn.width} ${drawn.height}`}
      aria-hidden="true"
    >
      <path class="WavePeek-water" d={drawn.d} />
      <path class="WavePeek-line" d={drawn.line} />
      {mark === undefined
        ? null
        : () => {
            const at = drawn.points[mark() ?? -1];
            return at === undefined ? null : (
              <path class="WavePeek-mark" d={`M${at.x},${at.y}V${drawn.height}`} />
            );
          }}
    </svg>
  );
}
