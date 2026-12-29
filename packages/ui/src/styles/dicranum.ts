/// <reference path="./css.d.ts" />
/**
 * dicranum's stylesheet (ADR 0046): the shapes of its table, filter fields and
 * charts, and its newspaper theme. Served at `/client/dicranum.css` and linked
 * only by a page that asks for it (`<Document dicranum>`), so the other pages
 * do not load it. All of it is in the `dicranum` layer, which `LAYERS` puts
 * under this package's own components: a pattern can set a `--ui-*` or a
 * component's variable without a stronger selector.
 */
import base from "dicranum/shapes/base.css" with { type: "text" };
import chart from "dicranum/shapes/chart.css" with { type: "text" };
import chips from "dicranum/shapes/chips.css" with { type: "text" };
import combo from "dicranum/shapes/combo.css" with { type: "text" };
import date from "dicranum/shapes/date.css" with { type: "text" };
import field from "dicranum/shapes/field.css" with { type: "text" };
import table from "dicranum/shapes/table.css" with { type: "text" };
import newspaper from "dicranum/themes/newspaper.css" with { type: "text" };

/** The shapes `dicranum/shapes/data.css` imports, by name and in its order (`dicranum.test.ts`). */
export const DICRANUM_SHAPES = { base, chart, chips, combo, date, field, table } as const;

export function dicranumCss(): string {
  const text = [...Object.values(DICRANUM_SHAPES), newspaper].map((css) => css.trim());
  return `@layer dicranum {\n${text.join("\n")}\n}\n`;
}
