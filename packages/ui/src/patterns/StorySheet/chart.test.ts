import { describe, expect, test } from "bun:test";
import { BOX, chartPaths, pointAt, xOf } from "./chart.ts";

describe("the story page's chart as numbers", () => {
  test("the line runs the box's width, the tallest at its top; the area closes on the floor", () => {
    const { line, area } = chartPaths([0, 5, 10]);
    expect(line).toBe(`M0,${BOX.height} L160,61.5 L${BOX.width},${BOX.top}`);
    expect(area).toBe(`${line} L${BOX.width},${BOX.height} L0,${BOX.height} Z`);
    // One height is a level line.
    expect(chartPaths([4]).line).toBe(`M0,${BOX.top} L${BOX.width},${BOX.top}`);
  });

  test("the point under a pointer is the nearest run, kept inside the chart", () => {
    expect([0, 0.24, 0.26, 0.5, 1].map((share) => pointAt(share, 3))).toEqual([0, 0, 1, 1, 2]);
    expect([-1, 2, Number.NaN].map((share) => pointAt(share, 3))).toEqual([0, 2, 0]);
    expect(pointAt(0.5, 1)).toBe(0);
    expect([0, 1, 2].map((point) => xOf(point, 3))).toEqual([0, 160, BOX.width]);
  });
});
