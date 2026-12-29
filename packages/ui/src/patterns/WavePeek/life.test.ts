import { describe, expect, test } from "bun:test";
import { smooth } from "./life.ts";

describe("smooth", () => {
  test("rounds a corner, keeps both ends and goes over no height reached", () => {
    const out = smooth([0, 0, 40, 0, 10]);
    expect(out[0]).toBe(0);
    expect(out[4]).toBe(10);
    expect(Math.max(...out)).toBeLessThan(40);
    expect(out[1]).toBeGreaterThan(0);
  });

  test("leaves one height, and none, as they are", () => {
    expect(smooth([7])).toEqual([7]);
    expect(smooth([])).toEqual([]);
  });
});
