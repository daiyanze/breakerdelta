import { expect, test } from "bun:test";
import { cssRules, cssValue, normalize, parseCss } from "./css.ts";
import { uiCss } from "./index.ts";

// The life of a wave (owner, 2026-12-22), as the stylesheet sets it.
const rules = cssRules(parseCss(uiCss()));

/** The last value `selector` gives `property`, under exactly this media query. */
function value(selector: string, property: string, media = ""): string | undefined {
  return rules
    .filter(
      (r) =>
        r.selector.split(",").some((s) => s.trim() === selector) &&
        r.media.join() === normalize(media),
    )
    .map((r) => cssValue(r, property))
    .filter((v) => v !== undefined)
    .at(-1);
}

test("the heading and the words are read out, inside the section's box", () => {
  expect(value(".WaveLife", "position")).toBe("relative");
  for (const selector of [".WaveLife-name", ".WaveLife-words"]) {
    expect(value(selector, "position")).toBe("absolute");
    expect(value(selector, "overflow")).toBe("hidden");
    expect(value(selector, "clip-path")).toBe(normalize("inset(50%)"));
    expect(value(selector, "display")).toBeUndefined();
  }
});

test("a finger on the water still scrolls the page up and down", () => {
  expect(value(".WaveScrub-water", "touch-action")).toBe("pan-y");
});

test("the keyboard's control is invisible, not removed, and its focus shows on the water", () => {
  expect(value(".WaveScrub-range", "opacity")).toBe("0");
  expect(value(".WaveScrub-range", "display")).toBeUndefined();
  expect(value(".WaveScrub-range:focus-visible + .WaveScrub-water", "outline")).toContain(
    "var(--focus-width)",
  );
});

test("with scripting off there is no control and no hint", () => {
  for (const selector of [".WaveScrub-range", ".WaveScrub-hint"]) {
    expect(value(selector, "display", "(scripting: none)")).toBe("none");
  }
});

test("the strokes do not scale with the stretched plot", () => {
  expect(value(".WaveScrub-dot", "vector-effect")).toBe("non-scaling-stroke");
});
