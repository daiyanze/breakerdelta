import { describe, expect, test } from "bun:test";
import echoesCss from "../patterns/SourceEchoes/SourceEchoes.css" with { type: "text" };
import headerCss from "../patterns/SourceHeader/SourceHeader.css" with { type: "text" };
import membersCss from "../patterns/SourceMembers/SourceMembers.css" with { type: "text" };
import rowCss from "../patterns/SourceRow/SourceRow.css" with { type: "text" };
import { TWO_COLUMNS_FROM } from "../tokens/index.ts";
import { cssRules, normalize, parseCss } from "./css.ts";

// The styles of the sources page and a group's page (issue 136) that their
// markup tests cannot see.

const DESKTOP = [normalize(`(min-width: ${TWO_COLUMNS_FROM})`)];

const decl = (css: string, selector: string, media: string[] = []) =>
  Object.fromEntries(
    cssRules(parseCss(css))
      .filter((r) => r.selector === selector && r.media.join() === media.join())
      .flatMap((r) => r.declarations),
  );

describe("a source row", () => {
  test("on phones the name takes the whole line, so the bar goes under it (README)", () => {
    expect(decl(rowCss, ".SourceRow")["flex-wrap"]).toBe("wrap");
    expect(decl(rowCss, ".SourceRow-source").flex).toBe("1 1 100%");
    expect(decl(rowCss, ".SourceRow-source", DESKTOP).flex).toBe("1 1 var(--sources-name-column)");
    // On phones the bar's column does not grow, so a wrapped status leaves every bar one length.
    expect(decl(rowCss, ".SourceRow-count").flex).toBe("0 1 var(--sources-count-column)");
    expect(decl(rowCss, ".SourceRow-count", DESKTOP).flex).toBe("1 1 var(--sources-count-column)");
    expect(decl(rowCss, ".SourceRow-status", DESKTOP).flex).toBe(
      "0 0 var(--sources-status-column)",
    );
  });

  test("the bar is hair with a blue value, 12px high, beside its number", () => {
    expect(decl(rowCss, ".SourceRow-count").display).toBe("flex");
    expect(decl(rowCss, ".SourceRow-bar").height).toBe("var(--sources-bar)");
    expect(decl(rowCss, ".SourceRow-track").fill).toBe("var(--hair)");
    expect(decl(rowCss, ".SourceRow-value").fill).toBe("var(--blue)");
    expect(decl(rowCss, ".SourceRow-number").flex).toBe("none");
  });

  test("a problem is red and bold; the name is a control's height", () => {
    expect(decl(rowCss, ".SourceRow-status[data-problem]")).toEqual({
      color: "var(--red)",
      "font-weight": "bold",
    });
    expect(decl(rowCss, ".SourceRow-link")["min-height"]).toBe("var(--control-min-height)");
  });
});
