/** @jsxImportSource dicranum */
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

  test("the count says how many waves and echoes are shown", () => {
    expect(html("default")).toMatch(/18 waves and \d+ echoes match/);
    expect(html("empty")).toContain("0 waves and 0 echoes match");
  });

  test("the page's head: its page, its name as the first heading, the span", () => {
    expect(html("default")).toContain(
      '<header class="DataDesk-head"><span class="DataDesk-head-note">Page 10</span>' +
        '<h1 class="DataDesk-head-title">Data</h1>' +
        '<span class="DataDesk-head-note">Nov 3 to Nov 23, 18 waves</span></header>',
    );
  });

  test("who held the page each day: a day, a bar, its part and the wave as a link", () => {
    const out = html("default");
    expect(out).toContain(">Who held the page each day</h2>");
    expect(out).toMatch(
      /<li class="DataDesk-row" data-front><span class="DataDesk-row-day">\d\d-\d\d<\/span><svg class="DataDesk-bar"[^>]*><rect width="\d+" height="4"><\/rect><\/svg><span class="DataDesk-row-figure">\d+%<\/span><a class="DataDesk-link DataDesk-row-title" href="#sample-\d+" lang="en">/,
    );
    expect(out).toContain(">The days a section surged</h2>");
    expect(html("empty")).toContain("No day stands out in this span.");
  });

  test("with no wave the table says so", () => {
    expect(html("empty")).toContain("No waves in this period.");
  });
});
