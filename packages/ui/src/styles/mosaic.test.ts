import { describe, expect, test } from "bun:test";
import { cssRules, parseCss } from "./css.ts";
import { uiCss } from "./index.ts";

describe("the front page's blocks", () => {
  const rules = cssRules(parseCss(uiCss())).filter((r) => /\.FrontBlocks/.test(r.selector));
  const declared = (property: string) =>
    rules.flatMap((r) =>
      r.declarations.filter(([p]) => p === property).map(([, v]) => `${r.selector}: ${v}`),
    );

  // Owner, 2026-12-13 and 2026-12-19: no rule, no top bar, no frame, no shadow on a block.
  test("no block has a rule, a frame or a shadow", () => {
    expect(declared("box-shadow")).toEqual([]);
    for (const p of ["border-top", "border-bottom", "border-block-start", "border-block-end"]) {
      expect(declared(p)).toEqual([]);
    }
    expect(declared("border")).toEqual([]);
  });
});
