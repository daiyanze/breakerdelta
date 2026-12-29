/// <reference lib="dom" />
import { type JSX, jsx } from "dicranum/jsx-runtime";

export type Component<P> = (props: P) => JSX.Element | null;

export type Jsonable<T> = T extends string | number | boolean | null | undefined
  ? T
  : T extends (...args: never[]) => unknown
    ? never
    : T extends readonly (infer U)[]
      ? readonly Jsonable<U>[]
      : T extends object
        ? { readonly [K in keyof T]: Jsonable<T[K]> }
        : never;

export const ISLAND_TAG = "bd-island";

export interface Island<P> {
  (props: P): JSX.Element;
  islandName: string;
  component: Component<P>;
}

export function island<P extends object>(
  name: string,
  component: Component<P> & (P extends Jsonable<P> ? unknown : "island props must be JSON"),
): Island<P> {
  const render = (props: P): JSX.Element =>
    jsx(ISLAND_TAG, {
      name,
      props: JSON.stringify(props),
      children: jsx(
        component as (props: object) => JSX.Element,
        props as P & Record<string, unknown>,
      ),
    });
  return Object.assign(render, { islandName: name, component });
}
