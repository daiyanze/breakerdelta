import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cjkFontsCss, controlHeights, dicranumCss, uiCss } from "@bd/ui/styles";
import { CJK_LANGUAGES } from "@bd/ui/tokens";

// "No control is shorter than 44px" (issue 112): the controls are read from
// the components' source, so one added later is held to it too.

const UI = join(import.meta.dir, "../../../../packages/ui/src");

/** A link, a button, a menu button or a field, and its first class, in JSX. */
const CONTROL =
  /<(?:a|button|summary|input|select|textarea|Button)\s(?:[^>]*?=>)*?[^>]*?\bclass=(?:"|\{`|\{[^"`}]*?["`])([\w-]+)/g;

/** Classes the pattern cannot read: their component puts them in a variable. */
const IN_VARIABLES = ["Masthead-item", "Masthead-link"];

function controlClasses(): string[] {
  const found = new Set(IN_VARIABLES);
  for (const file of new Bun.Glob("{primitives,patterns}/**/*.tsx").scanSync(UI)) {
    if (/\.(test|states)\.tsx$/.test(file)) continue;
    const source = readFileSync(join(UI, file), "utf8");
    for (const m of source.matchAll(CONTROL)) found.add(m[1] as string);
  }
  return [...found].sort();
}

/**
 * Links that are a run of text, not a control: a headline's or a topic's
 * title is the link itself, as tall as its type. The Button README's height
 * is a control's; WCAG 2.5.8 exempts targets inside text. Each one named
 * here, so a new link is a control until it is listed with its reason.
 */
const TEXT_LINKS: Readonly<Record<string, string>> = {
  "ConsentBar-privacy":
    "the privacy link at the end of the cookie choice bar's sentence (issue 155)",
  "FrontSheet-credit-link":
    "an image's credit under it, its hit area 44px (FrontSheet, 2026-12-28)",
  "FrontSheet-link": "a story's headline: text in a column of text (FrontSheet, 2026-12-28)",
  "FrontSheet-wire-link":
    "another publisher's headline under a story's text (FrontSheet, 2026-12-29)",
  "FrontSheet-row-link": "a brief's title, its hit area 44px (FrontSheet, 2026-12-28)",
  "ReportIssue-became": "the wave a launch became, in its line of facts (ReportIssue, 2026-12-21)",
  "ReportIssue-link": "a new launch's title; the title is the link (ReportIssue, 2026-12-21)",
  "StorySheet-report-link":
    "a report's headline in the list of what each source wrote (StorySheet, 2026-12-29)",
  "StorySheet-same-link": "another story's title in the rail (StorySheet, 2026-12-29)",
  "SubscribeForm-privacy": "the privacy link under the subscribe form's field (issue 81)",
  "WavePeek-echo": "an echo's title in the list under the chart (WavePeek)",
  "WhatHappened-link": "a link inside a sentence under the summary or its name (issue 127)",
};

/** dicranum's controls: as tall as its theme says (the last test here), not a rule of this package. */
const DICRANUM = ["btn"];

describe("no control is shorter than 44px (issue 112)", () => {
  test("every control has a control height", () => {
    const found = controlClasses();
    expect(found.filter((c) => c in TEXT_LINKS)).toEqual(Object.keys(TEXT_LINKS).sort());
    const classes = found.filter((c) => !(c in TEXT_LINKS) && !DICRANUM.includes(c));
    expect(classes).toEqual([
      "Band-link",
      "Colophon-link",
      "DataDesk-link",
      "DataLinks-item",
      "DeskBar-button",
      "DeskBar-link",
      "DeskBar-pick",
      "DeskMail-cancel",
      "DeskPreview-back",
      "DocsPage-card",
      "DocsPage-entry",
      "DocsPage-link",
      "DocsPage-result",
      "DocsPage-step",
      "DocsPage-stepLink",
      "DocsPage-summary",
      "Footer-bar-link",
      "Footer-beat-name",
      "Footer-link",
      "FrontSheet-wire-all",
      "IssueCalendar-link",
      "LandingFront-go",
      "LandingFront-row-name",
      "LandingNameplate-home",
      "LandingNameplate-link",
      "LandingNameplate-pick",
      "LandingNameplate-pick-link",
      "LandingNameplate-step",
      "LanguageMenu-button",
      "LanguageMenu-link",
      "MailAnswer-home",
      "Masthead-action",
      "Masthead-beat",
      "Masthead-beat-all",
      "Masthead-beat-button",
      "Masthead-button",
      "Masthead-home",
      "Masthead-item",
      "Masthead-link",
      "NewsImage-source",
      "OldIssues-back",
      "OldIssues-date",
      "OldIssues-lead",
      "OldIssues-step",
      "ReportIssue-all",
      "ReportIssue-back",
      "ReportIssue-credit",
      "ReportIssue-fresh-link",
      "ReportIssue-issue",
      "ReportIssue-kind",
      "ReportIssue-step",
      "ReportIssue-toggle",
      "ReportIssue-wave",
      "RunYourOwn-link",
      "SearchBox-field",
      "SearchNone-link",
      "SearchResults-row",
      "SourceRow-link",
      "StorySheet-all",
      "StorySheet-fact-link",
      "StorySheet-section",
      "StorySheet-step",
      "SubscribeForm-choice",
      "SubscribeForm-field",
      "SubscribeForm-submit",
      "SubscriptionPrefs-undo-button",
      "ThemeSwitch",
      "TopicHeader-credit",
      "TopicHeader-json",
      "TopicHeader-toggle",
      "TopicHeader-who",
      "WavePeek-chart",
      "WhatHappened-toggle",
    ]);
    expect(controlHeights(uiCss(), classes)).toEqual([]);
  });

  test("a control without one, or with a smaller one, is reported", () => {
    const css = [
      "@layer primitives {",
      ".A { min-height: var(--control-height); }",
      ".A:hover { min-height: var(--space-6); }",
      ".B { padding: var(--space-2); }",
      "}",
    ].join("\n");
    expect(controlHeights(css, ["A", "B"])).toEqual([
      ".B is given no control height",
      ".A:hover sets min-height: var(--space-6), not a control height",
    ]);
  });

  test("dicranum's buttons, fields and tabs are at least 44px in its newspaper theme", () => {
    const css = dicranumCss();
    for (const name of ["ui-control-h", "ui-row-h", "btn-h", "btn-small-h", "tabs-group-h"]) {
      const px = Number(new RegExp(`--${name}: (\\d+)px`).exec(css)?.[1]);
      expect({ name, tall: px >= 44 }).toEqual({ name, tall: true });
    }
  });
});

test("every face of the site's stylesheets is font-display: optional (issue 354)", () => {
  for (const css of [uiCss(), ...CJK_LANGUAGES.map((lang) => cjkFontsCss(lang))]) {
    const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? [];
    expect(faces.length).toBeGreaterThan(0);
    for (const face of faces) {
      expect(face.match(/font-display\s*:\s*([a-z-]+)/i)?.[1]).toBe("optional");
    }
  }
});
