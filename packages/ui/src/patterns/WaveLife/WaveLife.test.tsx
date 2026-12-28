/** @jsxImportSource dicra */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicra/jsx-runtime";
import { Document, renderDocument } from "../../runtime/index.ts";
import { unmarked } from "../../testing/html.ts";
import {
  areaPath,
  HEIGHT,
  type LifePoint,
  lifeSpan,
  linePath,
  MAX_POINTS,
  nearest,
  places,
  share,
  TOP,
  thin,
  WIDTH,
} from "./life.ts";
import lifeStates from "./WaveLife.states.tsx";
import { WaveLife, type WaveLifeProps } from "./WaveLife.tsx";

function body(node: JSX.Element): string {
  const html = unmarked(
    renderDocument(
      <Document lang="en" title="T">
        {node}
      </Document>,
    ),
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

function state(name: string): WaveLifeProps {
  const props = lifeStates.states[name];
  if (props === undefined) throw new Error(`the ${name} state`);
  return props;
}
const shown = (name: string) => body(<WaveLife {...state(name)} />);

/** A generator of numbers from 0 to 1, the same every run. */
function random(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

const H = 3_600_000;
const points = (heights: readonly number[]): LifePoint[] =>
  heights.map((height, i) => ({ at: i * H, height }));
const plot = (ps: readonly LifePoint[]) => places(ps, lifeSpan(ps.map((p) => p.at)));
/** Every number pair of a path. */
const pairs = (d: string) =>
  [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);

describe("the curve", () => {
  test("runs from edge to edge, the tallest near the top, a height of 0 on the bottom", () => {
    const at = plot(points([0, 100, 50]));
    expect(at.map((p) => p.x)).toEqual([0, WIDTH / 2, WIDTH]);
    expect(at.map((p) => p.y)).toEqual([HEIGHT, TOP, HEIGHT - (HEIGHT - TOP) / 2]);
  });

  test("shows no height that was not reached: a control point is between its two places", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const next = random(seed);
      const at = plot(points(Array.from({ length: 30 }, () => next() * 200)));
      const written = pairs(linePath(at));
      for (let i = 1; i < at.length; i++) {
        const [a, c1, c2, b] = written.slice(3 * i - 3, 3 * i + 1).map((p) => p[1]) as [
          number,
          number,
          number,
          number,
        ];
        // A cubic Bézier stays within the hull of its four points.
        for (const c of [c1, c2]) {
          expect(c).toBeGreaterThanOrEqual(Math.min(a, b) - 0.1);
          expect(c).toBeLessThanOrEqual(Math.max(a, b) + 0.1);
        }
      }
    }
  });

  test("one point, all at height 0: no NaN, no line where there is none", () => {
    expect(linePath(plot(points([126])))).toBe("");
    expect(areaPath(plot(points([126])))).toBe("");
    const flat = plot(points([0, 0, 0]));
    expect(flat.map((p) => p.y)).toEqual([HEIGHT, HEIGHT, HEIGHT]);
    expect(linePath(flat)).not.toContain("NaN");
    expect(share(5, { from: 5, to: 5 })).toBe(0);
  });

  test("the area closes on the bottom edge", () => {
    expect(areaPath(plot(points([1, 2])))).toEndWith(` L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`);
  });

  test("the mark goes to the nearest point", () => {
    expect([-5, 0, 49, 51, 260, 2000].map((x) => nearest([0, 100, 300], x))).toEqual([
      0, 0, 0, 1, 2, 2,
    ]);
    expect(nearest([], 5)).toBe(0);
  });
});

describe("a long history", () => {
  // A year of hourly scans.
  const year = points(Array.from({ length: 8760 }, (_, i) => 50 + 40 * Math.sin(i / 30)));
  year[4321] = { at: 4321 * H, height: 400 };
  year[7000] = { at: 7000 * H, height: 1 };

  test("is thinned, its ends, its peak and its trough kept, in order", () => {
    const few = thin(year);
    expect(few.length).toBeLessThanOrEqual(MAX_POINTS);
    expect(few[0]).toEqual(year[0] as LifePoint);
    expect(few.at(-1)).toEqual(year.at(-1) as LifePoint);
    expect(few).toContainEqual({ at: 4321 * H, height: 400 });
    expect(few).toContainEqual({ at: 7000 * H, height: 1 });
    for (let i = 1; i < few.length; i++) {
      expect((few[i] as LifePoint).at).toBeGreaterThan((few[i - 1] as LifePoint).at);
    }
  });

  test("up to the limit nothing is thinned", () => {
    const some = year.slice(0, MAX_POINTS);
    expect(thin(some)).toBe(some);
  });

  test("the drawing stays small", () => {
    expect(areaPath(plot(thin(year))).length).toBeLessThan(20_000);
  });
});

describe("the life of a wave", () => {
  const number = (html: string) => /<data class="WaveScrub-number" value="(\d+)">/.exec(html)?.[1];
  const told = (html: string) =>
    [
      ...(/<p class="WaveScrub-text">(.*?)<\/p>/.exec(html)?.[1] ?? "").matchAll(/<span>([^<]*)</g),
    ].map((m) => m[1]);

  test("a named section: the heading is read out, the plot is one image with a summary", () => {
    const html = shown("default");
    expect(html).toContain('<h2 class="WaveLife-name" id="topic-life">The life of a wave</h2>');
    expect(html).toMatch(/<svg class="WaveScrub-plot" role="img" aria-label="Wave height from /);
    expect(html).not.toContain("style=");
  });

  test("without scripting it already says the last scan: height, time, sources", () => {
    const html = shown("default");
    expect(number(html)).toBe("196");
    expect(told(html)).toEqual(["Nov\u00a019, 14:00", "6 sources, the latest is DEV.to"]);
  });

  test("a flat wave starts at its peak, and its water is marked", () => {
    const html = shown("flat");
    expect(number(html)).toBe("142");
    expect(told(html)[1]).toBe("High water");
    expect(html).toContain("data-flat");
    expect(shown("default")).not.toContain("data-flat");
  });

  test("the keyboard moves the mark: a range over every point, named, its value in words", () => {
    const html = shown("default");
    const input = /<input [^>]*>/.exec(html)?.[0] ?? "";
    expect(input).toContain('type="range"');
    expect(input).toContain('max="164"');
    expect(input).toContain('aria-label="Choose a scan"');
    expect(input).toContain(
      'aria-valuetext="196, Nov\u00a019, 14:00, 6 sources, the latest is DEV.to"',
    );
  });

  test("a line said twice in a row is sent once", () => {
    const html = shown("default");
    expect(html.match(/5 sources, the latest is Hacker News/g)).toHaveLength(1);
  });

  test("every moment and the heights are in words, the first cell of a row its heading", () => {
    const html = shown("default");
    for (const e of state("default").events) {
      expect(html).toContain(`<time datetime="${e.at}">${e.time}</time> ${e.what}</li>`);
    }
    expect(html).toContain('<tr><th scope="row">Nov 12</th><td>148</td>');
  });

  test("one point: level water, no mark to move, no hint", () => {
    const html = shown("one");
    expect(number(html)).toBe("60");
    expect(html).toContain(`d="M0,${TOP}H${WIDTH}V${HEIGHT}H0Z"`);
    expect(html).not.toContain("<input");
    expect(html).not.toContain("WaveScrub-hint");
  });

  test("nothing at all still renders, and nothing is NaN in any state", () => {
    for (const name of Object.keys(lifeStates.states)) {
      expect(shown(name)).not.toMatch(/NaN|Infinity/);
    }
  });

  test("two scans at one instant are one, the later", () => {
    const at = "2026-11-19T10:00:00Z";
    const html = body(
      <WaveLife
        {...state("default")}
        start={at}
        points={[
          { at, height: 50, time: "a" },
          { at, height: 100, time: "b" },
        ]}
      />,
    );
    expect(number(html)).toBe("100");
  });

  test("the mark's start is drawn even when the history is thinned", () => {
    const { points } = state("long");
    const mid = points[701];
    if (mid === undefined) throw new Error("no point");
    const html = body(<WaveLife {...state("long")} start={mid.at} />);
    expect(told(html)[0]).toBe(mid.time);
  });

  test("text is text", () => {
    const html = body(<WaveLife {...state("default")} name="<b>" hint="<i>" summary={'"><b>'} />);
    expect(html).not.toMatch(/<(b|i)>/);
  });
});
