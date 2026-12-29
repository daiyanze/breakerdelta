import type { Component } from "./island.ts";

export interface States<P> {
  component: Component<P>;
  states: { readonly [name: string]: P };
}

export function states<P>(
  component: Component<P>,
  states: { readonly [name: string]: NoInfer<P> },
): States<P> {
  return { component, states };
}
