import { describe, expect, test } from "bun:test";
import { belongDecision, offIds } from "./belong.ts";

describe("belongDecision (ADR 0047)", () => {
  test("nothing named: keep", () => {
    expect(belongDecision(5, 0)).toBe("keep");
    expect(belongDecision(0, 0)).toBe("keep");
  });
  test("up to half named: those leave", () => {
    expect(belongDecision(5, 1)).toBe("remove");
    expect(belongDecision(6, 3)).toBe("remove");
  });
  test("more than half named: nothing leaves", () => {
    expect(belongDecision(5, 3)).toBe("hold");
    expect(belongDecision(3, 3)).toBe("hold");
  });
});

describe("offIds", () => {
  test("keeps offered ids once each", () => {
    expect(offIds(["a", "b"], ["b", "b"])).toEqual(["b"]);
    expect(offIds(["a"], [])).toEqual([]);
  });
  test("an id that was not offered voids the answer", () => {
    expect(offIds(["a", "b"], ["b", "x"])).toBeNull();
  });
});
