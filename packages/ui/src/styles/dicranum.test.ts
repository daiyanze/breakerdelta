import { describe, expect, test } from "bun:test";
import data from "dicranum/shapes/data.css" with { type: "text" };
import newspaper from "dicranum/themes/newspaper.css" with { type: "text" };
import { colorOf } from "../tokens/index.ts";
import { DICRANUM_SHAPES, dicranumCss } from "./dicranum.ts";
import { uiCss } from "./index.ts";

describe("dicranum.css (ADR 0046)", () => {
  test("holds every shape dicranum's data.css imports, in its order", () => {
    const imported = [...data.matchAll(/"\.\/([a-z]+)\.css"/g)].map((m) => m[1]);
    expect(imported.length).toBeGreaterThan(0);
    expect(Object.keys(DICRANUM_SHAPES)).toEqual(imported as string[]);
  });

  test("is one layer, under this package's components, with no import and no style of its own", () => {
    const css = dicranumCss();
    expect(css).toStartWith("@layer dicranum {");
    expect(css).not.toContain("@import");
    expect(uiCss()).toStartWith("@layer tokens, base, dicranum, primitives, patterns;");
  });

  test("the theme's paper, ink and accents are the design tokens'", () => {
    const value = (name: string) =>
      new RegExp(`--ui-${name}: light-dark\\((#\\w+), (#\\w+)\\)`).exec(newspaper)?.slice(1);
    const token = (name: "paper" | "ink" | "blue") => [
      colorOf(name, "light").toLowerCase(),
      colorOf(name, "dark").toLowerCase(),
    ];
    expect(value("bg")).toEqual(token("paper"));
    expect(value("fg")).toEqual(token("ink"));
    expect(value("focus")).toEqual(token("blue"));
    expect(value("chart-1")).toEqual(token("blue"));
  });
});
