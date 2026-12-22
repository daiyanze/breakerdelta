import { describe, expect, test } from "bun:test";
import { area } from "./area.ts";

const box = { width: 100, height: 40 };

describe("a wave's small area chart", () => {
  test("a wave as old as the window has the whole box, the tallest height at the top", () => {
    expect(area([10, 20, 40], { max: 40, points: 3, box })).toEqual({
      width: 100,
      height: 40,
      d: expect.stringMatching(/^M0,30 C.* 100,0 L100,40 L0,40 Z$/),
    });
  });

  test("a younger one starts at 0 and is as long as its part of the window, never too short to see", () => {
    const half = area([20, 40], { max: 40, points: 5, box });
    expect(half?.width).toBe(50);
    expect(half?.d).toStartWith("M0,40 ");
    expect(area([40], { max: 40, points: 25, box })?.width).toBe(36);
  });

  test("heights over the scale are at its top; nothing to draw is no chart", () => {
    expect(area([80, 80], { max: 40, points: 2, box })?.d).toStartWith("M0,0 ");
    expect(area([], { max: 40, points: 2, box })).toBeNull();
    expect(area([0, 0], { max: 0, points: 2, box })).toBeNull();
  });
});
