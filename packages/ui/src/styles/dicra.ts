/// <reference path="./css.d.ts" />
/**
 * dicra's stylesheet (ADR 0046): the shapes of its table, filter fields and
 * charts, and its newspaper theme. Served at `/client/dicra.css` and linked
 * only by a page that asks for it (`<Document dicra>`), so the other pages
 * do not load it. All of it is in the `dicra` layer, which `LAYERS` puts
 * under this package's own components: a pattern can set a `--ui-*` or a
 * component's variable without a stronger selector.
 */
import base from "dicra/shapes/base.css" with { type: "text" };
import chart from "dicra/shapes/chart.css" with { type: "text" };
import chips from "dicra/shapes/chips.css" with { type: "text" };
import combo from "dicra/shapes/combo.css" with { type: "text" };
import date from "dicra/shapes/date.css" with { type: "text" };
import field from "dicra/shapes/field.css" with { type: "text" };
import table from "dicra/shapes/table.css" with { type: "text" };
import newspaper from "dicra/themes/newspaper.css" with { type: "text" };

/** The shapes `dicra/shapes/data.css` imports, by name and in its order (`dicra.test.ts`). */
export const DICRA_SHAPES = { base, chart, chips, combo, date, field, table } as const;

export function dicraCss(): string {
  const text = [...Object.values(DICRA_SHAPES), newspaper].map((css) => css.trim());
  return `@layer dicra {\n${text.join("\n")}\n}\n`;
}
