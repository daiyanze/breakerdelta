import { describe, expect, test } from "bun:test";
import { newHeadlines, titleKey } from "./title.ts";

describe("titleKey", () => {
  test("case, width, spacing, punctuation and the outlet at the end do not count", () => {
    const key = titleKey("Acme ships Rocket 2.0");
    for (const same of [
      "ACME ships “Rocket 2.0”!",
      "Acme ships Rocket 2.0 - The Example Times",
      "Acme  ships Rocket 2.0 | Example",
      "Ａｃｍｅ ships Rocket 2.0",
    ])
      expect(titleKey(same)).toBe(key);
  });

  test("another version, another headline and a hyphen inside a word do", () => {
    expect(titleKey("Acme ships Rocket 3.0")).not.toBe(titleKey("Acme ships Rocket 2.0"));
    expect(titleKey("Acme pre-orders open")).toBe("acmepreordersopen");
    expect(titleKey("火箭公司发布新模型")).not.toBe(titleKey("火箭公司召回新模型"));
  });

  test("a title that is all outlet or all signs keeps a key", () => {
    expect(titleKey("!!! - Example")).toBe("example");
    expect(titleKey("!!!")).toBe("!!!");
  });
});

describe("newHeadlines", () => {
  test("counts each new headline once and none already known", () => {
    expect(newHeadlines(["A b - One", "A b - Two", "C d", "Known"], ["known - Three"])).toBe(2);
    expect(newHeadlines([], ["x"])).toBe(0);
  });
});
