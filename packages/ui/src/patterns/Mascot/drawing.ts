import type { JSX } from "dicranum/jsx-runtime";

export interface Drawing {
  viewBox: string;
  shapes: () => JSX.Element;
}
