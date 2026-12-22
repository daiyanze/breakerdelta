import { describe, expect, test } from "bun:test";
import { cssRules, parseCss } from "./css.ts";
import { uiCss } from "./index.ts";

describe("the front page's stylesheet", () => {
  const rules = cssRules(parseCss(uiCss())).filter((r) =>
    /\.(?:Mosaic|FrontBlocks)/.test(r.selector),
  );
  const declared = (property: string) =>
    rules.flatMap((r) =>
      r.declarations.filter(([p]) => p === property).map(([, v]) => `${r.selector}: ${v}`),
    );

  // Owner, 2026-12-13 and 2026-12-19: no rule, no top bar, no frame, no shadow on a tile.
  test("no story or block has a rule, a frame or a shadow", () => {
    expect(declared("box-shadow")).toEqual([]);
    for (const p of ["border-top", "border-bottom", "border-block-start", "border-block-end"]) {
      expect(declared(p)).toEqual([]);
    }
    expect(declared("border")).toEqual([]);
  });

  test("three columns from the three-column breakpoint, two from the two-column one, one below", () => {
    const grid = rules.filter((r) => r.selector === ".Mosaic-grid");
    const columns = (media: string) =>
      grid
        .filter((r) => r.media.join() === media)
        .flatMap((r) => r.declarations)
        .find(([p]) => p === "grid-template-columns")?.[1];
    expect(columns("")).toBe("minmax(0,1fr)");
    expect(columns("(min-width: 960px)")).toBe("repeat(2,minmax(0,1fr))");
    expect(columns("(min-width: 1200px)")).toBe("repeat(3,minmax(0,1fr))");
  });
});
