import { describe, expect, test } from "bun:test";
import data from "dicranum/shapes/data.css" with { type: "text" };
import newspaper from "dicranum/themes/newspaper.css" with { type: "text" };
import { colorOf, NEWSPRINT } from "../tokens/index.ts";
import { DICRANUM_SHAPES, dicranumCss } from "./dicranum.ts";
import { uiCss } from "./index.ts";

describe("dicranum.css (ADR 0046)", () => {
  test("holds every shape dicranum's data.css imports, in its order", () => {
    const imported = [...data.matchAll(/"\.\/([a-z]+)\.css"/g)].map((m) => m[1]);
    expect(imported.length).toBeGreaterThan(0);
    expect(Object.keys(DICRANUM_SHAPES).slice(0, imported.length)).toEqual(imported as string[]);
  });

  test("is one layer, under this package's components, with no import and no style of its own", () => {
    const css = dicranumCss();
    expect(css).toStartWith("@layer dicranum {");
    expect(css).not.toContain("@import");
    expect(uiCss()).toStartWith("@layer tokens, base, dicranum, primitives, patterns;");
  });

  test("the theme is the reader's pages' newsprint: their colours are its colours", () => {
    const value = (name: string) =>
      new RegExp(`--ui-${name}: light-dark\\((#\\w+), (#\\w+)\\)`).exec(newspaper)?.slice(1);
    const ink = (name: keyof typeof NEWSPRINT) => [
      NEWSPRINT[name].light.toLowerCase(),
      NEWSPRINT[name].dark.toLowerCase(),
    ];
    expect(value("bg")).toEqual(ink("paper"));
    expect(value("fg")).toEqual(ink("ink"));
    expect(value("muted")).toEqual(ink("ink-2"));
    expect(value("line")).toEqual(ink("hair"));
    expect(value("hover")).toEqual(ink("tint"));
    const blue = [colorOf("blue", "light").toLowerCase(), colorOf("blue", "dark").toLowerCase()];
    expect(value("focus")).toEqual(blue);
    expect(value("chart-1")).toEqual(blue);
  });

  test("every variable this package sets on top is one the theme has, every value a token's", () => {
    const css = dicranumCss();
    const block = css.slice(css.indexOf(":root[data-ui] {"));
    const names = [...block.matchAll(/^ {2}(--[\w-]+):/gm)].map((m) => m[1]);
    expect(names.length).toBeGreaterThan(10);
    for (const name of names) expect(newspaper).toContain(`${name}:`);
    for (const [, used] of block.matchAll(/var\((--[\w-]+)/g))
      expect(uiCss()).toContain(`${used}:`);
  });
});
