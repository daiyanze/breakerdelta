import type { JSX } from "dicranum/jsx-runtime";

/** One pose: the shapes of its drawing and the box they are drawn in. */
export interface Drawing {
  viewBox: string;
  /** Painted by the `Mascot-fill-*` and `Mascot-stroke-*` classes alone. */
  shapes: () => JSX.Element;
}
