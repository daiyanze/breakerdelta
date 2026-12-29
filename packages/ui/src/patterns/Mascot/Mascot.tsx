/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { BREAKER } from "./breaker.tsx";
import { DELTA } from "./delta.tsx";
import type { Drawing } from "./drawing.ts";

export type DeltaPose = keyof typeof DELTA;
export type BreakerPose = keyof typeof BREAKER;

export const DELTA_POSES = Object.keys(DELTA) as DeltaPose[];
export const BREAKER_POSES = Object.keys(BREAKER) as BreakerPose[];

export type MascotPose =
  | { mascot: "delta"; pose: DeltaPose }
  | { mascot: "breaker"; pose: BreakerPose };

export type MascotProps = MascotPose & {
  label?: string;
};

export function Mascot(props: MascotProps): JSX.Element {
  const drawing: Drawing = props.mascot === "delta" ? DELTA[props.pose] : BREAKER[props.pose];
  return (
    <svg
      class="Mascot"
      viewBox={drawing.viewBox}
      data-mascot={props.mascot}
      data-pose={props.pose}
      role={props.label === undefined ? undefined : "img"}
      aria-label={props.label}
      aria-hidden={props.label === undefined ? true : undefined}
    >
      {drawing.shapes()}
    </svg>
  );
}
