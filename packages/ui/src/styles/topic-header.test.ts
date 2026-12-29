import { expect, test } from "bun:test";
import { TWO_COLUMNS_FROM } from "../tokens/index.ts";
import { cssRules, cssValue, normalize, parseCss } from "./css.ts";
import { uiCss } from "./index.ts";

// The topic header (owner, 2026-12-22), as the stylesheet sets it.
const rules = cssRules(parseCss(uiCss()));
const WIDE = normalize(`(min-width: ${TWO_COLUMNS_FROM})`);

/** The last value `selector` gives `property`, under exactly this media query. */
function value(selector: string, property: string, media = ""): string | undefined {
  return rules
    .filter((r) => r.selector === selector && r.media.join() === normalize(media))
    .map((r) => cssValue(r, property))
    .filter((v) => v !== undefined)
    .at(-1);
}

test("only a header with a picture has a second column, from the breakpoint", () => {
  expect(value(".TopicHeader", "grid-template-columns")).toBe(normalize("minmax(0, 1fr)"));
  expect(value(".TopicHeader", "grid-template-columns", WIDE)).toBeUndefined();
  expect(value(".TopicHeader[data-picture]:not([data-sheet])", "grid-template-columns", WIDE)).toBe(
    normalize("minmax(0, 1fr) var(--mosaic-lead-picture)"),
  );
});

test("the image is shown whole", () => {
  expect(value(".TopicHeader-image", "object-fit")).toBe("contain");
});

test("Save image is only on phones", () => {
  expect(value(".TopicHeader-save", "display")).toBe("inline-flex");
  expect(value(".TopicHeader-save", "display", WIDE)).toBe("none");
});
