/// <reference path="./css.d.ts" />
import base from "dicranum/shapes/base.css" with { type: "text" };
import button from "dicranum/shapes/button.css" with { type: "text" };
import card from "dicranum/shapes/card.css" with { type: "text" };
import chart from "dicranum/shapes/chart.css" with { type: "text" };
import chips from "dicranum/shapes/chips.css" with { type: "text" };
import choice from "dicranum/shapes/choice.css" with { type: "text" };
import combo from "dicranum/shapes/combo.css" with { type: "text" };
import date from "dicranum/shapes/date.css" with { type: "text" };
import field from "dicranum/shapes/field.css" with { type: "text" };
import form from "dicranum/shapes/form.css" with { type: "text" };
import item from "dicranum/shapes/item.css" with { type: "text" };
import notice from "dicranum/shapes/notice.css" with { type: "text" };
import page from "dicranum/shapes/page.css" with { type: "text" };
import shell from "dicranum/shapes/shell.css" with { type: "text" };
import table from "dicranum/shapes/table.css" with { type: "text" };
import tabs from "dicranum/shapes/tabs.css" with { type: "text" };
import newspaper from "dicranum/themes/newspaper.css" with { type: "text" };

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
  page,
  card,
  item,
  notice,
  form,
  choice,
  shell,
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
