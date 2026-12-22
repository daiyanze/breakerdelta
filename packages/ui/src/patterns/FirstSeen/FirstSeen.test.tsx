/** @jsxImportSource preact */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import firstSeenStates from "./FirstSeen.states.tsx";
import { FirstSeen, type FirstSeenProps } from "./FirstSeen.tsx";

const base = firstSeenStates.states.default as FirstSeenProps;
const html = (over: Partial<FirstSeenProps> = {}) =>
  renderDocument(<FirstSeen {...base} {...over} />).replace("<!doctype html>", "");
const order = (out: string) =>
  [...out.matchAll(/class="FirstSeen-(row|wave)"/g)].map((m) => m[1]).join(" ");

describe("who had it first", () => {
  test("a section named by its heading, a row a source with its time, name, title and count", () => {
    const out = html();
    expect(out).toStartWith('<section class="FirstSeen" aria-labelledby="first-seen"><h2');
    expect(out).toContain(
      '<li class="FirstSeen-row"><time class="FirstSeen-time" datetime="2026-11-12T16:05:00+09:00">16:05</time><span class="FirstSeen-source">Lobsters</span><a class="FirstSeen-title FirstSeen-link" href="https://example.com/1-1605" lang="en">The founder is not coming back</a><span class="FirstSeen-count">4 reports</span></li>',
    );
  });

  test("the moment of the wave stands where it came, first and last included", () => {
    const at = (before: number) =>
      order(html({ wave: { before, at: "2026-11-12T09:00:00Z", lead: "x" } })).slice(0, 23);
    expect(at(0)).toBe("wave row row row row ro");
    expect(at(3)).toBe("row row row wave row ro");
    expect(at(4)).toBe("row row row row wave ro");
  });

  test("the rest is behind a details, closed, and left out when there is none", () => {
    const out = html();
    expect(out).toContain('<details class="FirstSeen-rest"><summary');
    expect(html({ open: true })).toMatch(/<details [^>]*open/);
    const { rest: _rest, ...none } = base;
    expect(renderDocument(<FirstSeen {...none} />)).not.toContain("<details");
  });

  test("a report with no address to link to is text; text is text", () => {
    const row = {
      id: "e",
      at: "2026-11-12T09:00:00Z",
      time: "t",
      source: "<b>s</b>",
      title: { text: "<i>t</i>", lang: "ja" },
    };
    const out = html({ rows: [row] });
    expect(out).toContain('<span class="FirstSeen-title" lang="ja">&lt;i>t&lt;/i></span>');
    expect(out).not.toContain("<b>");
  });
});
