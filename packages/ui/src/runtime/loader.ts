import type { Component } from "./island.ts";
import { watchMenus } from "./menu.ts";

const ISLAND_TAG = "bd-island";

const NAME = /^[A-Z][A-Za-z0-9]*$/;

interface IslandModule {
  default: { component: Component<object> };
}

class IslandElement extends HTMLElement {
  hydrated = false;

  connectedCallback(): void {
    const name = this.getAttribute("name");
    if (name === null || !NAME.test(name)) {
      console.error(`${ISLAND_TAG}: not an island name: ${name}`);
      return;
    }
    const props = JSON.parse(this.getAttribute("props") ?? "{}") as object;
    const url = new URL(`${name}.island.js`, import.meta.url).href;
    void Promise.all([import("dicranum/hydrate"), import(url) as Promise<IslandModule>]).then(
      ([{ hydrate }, module]) => {
        hydrate(this, () => module.default.component(props));
        this.hydrated = true;
      },
    );
  }
}

if (customElements.get(ISLAND_TAG) === undefined) customElements.define(ISLAND_TAG, IslandElement);

watchMenus(document);
