/** @jsxImportSource dicranum */
import { expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import WavePeek from "./WavePeek.island.tsx";
import wavePeekStates from "./WavePeek.states.tsx";

const shown = (name: string) => {
  const props = wavePeekStates.states[name];
  if (props === undefined) throw new Error(`no state ${name}`);
  return renderDocument(<WavePeek {...props} />);
};

test("until it runs it is the chart in a named button, closed, with no mark", () => {
  const html = shown("default");
  expect(html).toContain('<bd-island name="WavePeek"');
  expect(html).toContain(
    '<button type="button" class="WavePeek-chart" aria-expanded="false" aria-label="Echoes in the wave “Founder CEO is out”">',
  );
  expect(html).toContain('<svg class="WavePeek-area" viewBox="0 0 200 56" aria-hidden="true">');
  for (const gone of ["WavePeek-panel", "WavePeek-mark"]) expect(html).not.toContain(gone);
});

test("a young wave's chart is shorter; nothing is NaN in any state", () => {
  expect(shown("young")).toContain('viewBox="0 0 72 56"');
  for (const name of Object.keys(wavePeekStates.states)) {
    expect(shown(name)).not.toMatch(/NaN|Infinity/);
  }
});
