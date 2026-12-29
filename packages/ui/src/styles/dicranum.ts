/// <reference path="./css.d.ts" />
/**
 * dicranum's stylesheet (ADR 0046): the shapes of the components the site
 * uses, and its newspaper theme. Served at `/client/dicranum.css` and linked by every
 * page (`Document`). All of it is in the `dicranum` layer, which `LAYERS`
 * puts under this package's own components: a pattern can set a `--ui-*` or
 * a component's variable without a stronger selector.
 *
 * The theme holds the newspaper's colours and sizes. `ours` joins it to the
 * tokens: the families this site serves (and each language's), and, on the
 * pages that are not on newsprint (landing, docs, desk), Tide Paper's
 * colours.
 */
import base from "dicranum/shapes/base.css" with { type: "text" };
import button from "dicranum/shapes/button.css" with { type: "text" };
import chart from "dicranum/shapes/chart.css" with { type: "text" };
import chips from "dicranum/shapes/chips.css" with { type: "text" };
import combo from "dicranum/shapes/combo.css" with { type: "text" };
import date from "dicranum/shapes/date.css" with { type: "text" };
import field from "dicranum/shapes/field.css" with { type: "text" };
import table from "dicranum/shapes/table.css" with { type: "text" };
import tabs from "dicranum/shapes/tabs.css" with { type: "text" };
import newspaper from "dicranum/themes/newspaper.css" with { type: "text" };

/**
 * The shapes by name: every one `dicranum/shapes/data.css` imports, in its
 * order (`dicranum.test.ts`), then the controls'.
 */
export const DICRANUM_SHAPES = {
  base,
  chart,
  chips,
  combo,
  date,
  field,
  table,
  button,
  tabs,
} as const;

const ours = `
:root[data-ui] {
  --ui-font: var(--font-ui, var(--font-body));
  --btn-font: var(--font-body);
  --tabs-font: var(--font-body);
  --tabs-text: var(--type-body-size);
  --head-font: var(--font-display);
  --card-font: var(--font-display);
  --cht-font: var(--font-display);
  --dlg-font: var(--font-display);
  --prose-font: var(--font-display);
}
:root[data-ui]:not([data-sheet]) {
  --ui-bg: var(--paper);
  --ui-surface: var(--paper);
  --ui-raised: var(--paper);
  --ui-field: var(--paper);
  --ui-field-hover: var(--tint);
  --ui-hover: var(--tint);
  --ui-fg: var(--ink);
  --ui-muted: var(--ink-2);
  --ui-line: var(--hair);
  --ui-accent: var(--ink);
  --ui-on-accent: var(--paper);
}
`;

export function dicranumCss(): string {
  const text = [...Object.values(DICRANUM_SHAPES), newspaper, ours].map((css) => css.trim());
  return `@layer dicranum {\n${text.join("\n")}\n}\n`;
}
