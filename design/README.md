# Design

The UI design for Breaker Delta: the Tide Paper design system, the newspaper pages, and the approved desk strings. The UI issues (label `ui`) point here.

## What is in this folder

| Path | What it is |
| --- | --- |
| `system/README.md` | The design system's brand book: principles, page list, decisions. Written in Chinese. |
| `system/tokens.json` | Colours (light and dark), type scale, spacing, radius, shadow, line widths. The source for CSS variables. |
| `system/components/<Name>/README.md` | What each component is and its rules. Written in Chinese. |
| `system/components/<Name>/preview.html` | A small standalone HTML preview of the component. Opens in a browser. |
| `newspaper/README.md` | The newspaper pages' design (2026-12-28), which most public pages now follow. |
| `strings/*.json` | Desk strings in English, Chinese and Japanese, keyed. Approved on 2026-11-21. |
| `strings/reviewed-tables.zh.md` | The same strings as review tables, with runtime values marked `[ ]`. |

## Rules for building from these files

- Take colour, type size and spacing from `system/tokens.json`. Do not copy literal values.
- Components are built from this design system. No third-party component library is used but dicranum, the owner's own (ADR 0046).

## The old boards

The Tide Paper boards of 2026-11 (`boards/<Name>.dc.html`, numbered 01 to 52) were removed on 2026-12-29: most pages they draw were rebuilt as newspaper pages since, and the code is what the rest look like. A comment or a `SPEC.md` that names a board, such as `Front2.dc.html` (board 01), names a file in the git history: `git show 8bda7a65:design/boards/Front2.dc.html`.

## Landing page boards

The official root domain's landing page and a beat's links to its sister
beats (ADR 0026) are in [`landing/`](landing/README.md), with their own index.
