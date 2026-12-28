/** @jsxImportSource dicra */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import DataDesk from "./DataDesk.island.tsx";
import states from "./DataDesk.states.tsx";

const html = (name: string) => {
  const props = states.states[name];
  if (props === undefined) throw new Error(`no state ${name}`);
  return renderDocument(<DataDesk {...props} />);
};

describe("DataDesk", () => {
  test("the server writes the fields, both charts and both tables", () => {
    const out = html("default");
    expect(out).toContain('name="DataDesk"');
    for (const text of ["Peak day", "Waves by peak day", "Waves by category", "Every wave"]) {
      expect(out).toContain(text);
    }
    expect(out).toContain("Category by time");
    expect(out.match(/<table/g)?.length).toBeGreaterThanOrEqual(2);
  });

  test("every wave's title is a link in the table the server writes", () => {
    expect(html("default")).toContain(
      '<a class="DataDesk-link" href="#sample-0" lang="en">A sample harbour reopens (1)</a>',
    );
  });

  test("the count says how many waves are shown", () => {
    expect(html("default")).toContain("18 waves");
    expect(html("empty")).toContain("0 waves");
  });

  test("with no wave the table says so", () => {
    expect(html("empty")).toContain("No waves in this period.");
  });
});
