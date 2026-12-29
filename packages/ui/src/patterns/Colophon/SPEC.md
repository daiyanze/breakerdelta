# Colophon

## Purpose

The strip a newspaper page of the site closes with, over the footer: what
the paper is, the index of its pages with their page numbers, and the
edition the reader holds. Server-rendered, not an island.

## Design

- `design/newspaper/README.md`, "The colophon" (owner's prototype,
  2026-12-28): a double rule over it and a thin one under; three parts,
  the middle one twice as wide, thin lines between them; the index in two
  columns, each name joined to its page number by a dotted leader; the
  edition set to the end. On phones the parts stack with a thin line
  between them.
- Sizes take the type scale: the names in `kicker` at the masthead's
  weight, the rest in `small`.

## Props

- `brand`: the paper's name and its line.
- `index`: the title and the pages (`href`, `label`, `page`), in the
  navigation's order.
- `edition`: the date and its lines; left out on a site with no edition.

## States

`default`, `no-edition`, `long` (a long line and a long page name wrap; the
leader shrinks to nothing), `zh`.

## Do not

- Do not number an issue: the site keeps no count of its editions.
- Do not put a control or a form here; the footer holds them.
