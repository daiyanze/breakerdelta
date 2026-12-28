/** @jsxImportSource preact */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import nextStates from "./NextWaves.states.tsx";
import { NextWaves, type NextWavesProps } from "./NextWaves.tsx";

const base = nextStates.states.default as NextWavesProps;
const html = (over: Partial<NextWavesProps> = {}) =>
  renderDocument(<NextWaves {...base} {...over} />).replace("<!doctype html>", "");

describe("read next", () => {
  test("a named section with a wave an item: its number, its chart, its headline, one line", () => {
    const out = html();
    expect(out).toStartWith('<section class="NextWaves" aria-labelledby="next-waves"><h2');
    expect(out.match(/<li class="NextWaves-wave">/g)).toHaveLength(3);
    expect(out.match(/<svg class="WavePeek-area"/g)).toHaveLength(3);
    expect(out).toContain('<a class="NextWaves-link" href="/topic/coding-agent-limits" lang="en">');
    expect(out).toContain('<p class="NextWaves-meta">5 sources, up 18%</p>');
  });

  test("stacked, for a page's rail: marked so, the same items", () => {
    const out = html({ stacked: true });
    expect(out).toStartWith(
      '<section class="NextWaves" aria-labelledby="next-waves" data-stacked="true"><h2',
    );
    expect(out.match(/<li class="NextWaves-wave">/g)).toHaveLength(3);
  });

  test("a wave whose day is not known has no chart and no line", () => {
    const wave = { href: "/topic/x", title: { text: "<b>", lang: "ja" }, height: 12.6 };
    const out = html({ waves: [wave] });
    expect(out).toContain('<span class="NextWaves-number">13</span></p>');
    expect(out).not.toContain("<svg");
    expect(out).not.toContain("NextWaves-meta");
    expect(out).not.toContain("<b>");
  });
});
