/** @jsxImportSource dicranum */
import { afterEach, beforeEach, expect, test } from "bun:test";
import { render } from "dicranum";
import { enterDom, settle } from "../../testing/dom.ts";
import DeskTable, { type DeskTableProps } from "./DeskTable.island.tsx";
import tableStates from "./DeskTable.states.tsx";

// A search with no match and a table with no rows say different things.

const props = (name: "default" | "empty") => tableStates.states[name] as unknown as DeskTableProps;

let dom: ReturnType<typeof enterDom>;
beforeEach(() => {
  dom = enterDom({});
});
afterEach(() => dom.leave());

async function shown(name: "default" | "empty", typed?: string): Promise<string> {
  const stop = render(dom.root, () => DeskTable.component(props(name)));
  await settle();
  const field = dom.root.querySelector("input");
  if (typed !== undefined && field) {
    field.value = typed;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((done) => setTimeout(done, 400));
    await settle();
  }
  const text = dom.root.textContent ?? "";
  stop();
  return text;
}

test("a search that finds nothing says no row matches, not that there are none", async () => {
  const text = await shown("default", "zzzz");
  expect(text).toContain("No row matches.");
  expect(text).not.toContain("No scan yet.");
});

test("a table with no rows says so", async () => {
  expect(await shown("empty")).toContain("No scan yet.");
});
