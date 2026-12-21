/** @jsxImportSource preact */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import reportIssueStates from "./ReportIssue.states.tsx";
import { REPORT_HIGHLIGHTS, ReportIssue, type ReportIssueProps } from "./ReportIssue.tsx";

const html = (p: ReportIssueProps) =>
  renderDocument(<ReportIssue {...p} />).replace("<!doctype html>", "");

function state(name: string): ReportIssueProps {
  const props = reportIssueStates.states[name];
  if (props === undefined) throw new Error(`no state ${name}`);
  return props;
}

/** A state without the past issues and the bar above: the report alone. */
function alone(name: string): ReportIssueProps {
  const { archive: _archive, pager: _pager, ...rest } = state(name);
  return rest;
}

const count = (text: string, part: string) => text.split(part).length - 1;

describe("a report's page (owner, 2026-12-20)", () => {
  test("a named section; with no guide the lead comes first: its flag, headline, summary and peak", () => {
    const out = html(alone("default"));
    expect(out).toStartWith(
      '<section class="ReportIssue" aria-label="Weekly report, Nov 16 to Nov 22">' +
        '<article class="ReportIssue-lead"><div class="ReportIssue-lead-words"><p class="ReportIssue-kicker">' +
        '<strong class="ReportIssue-flag">Lead</strong></p>' +
        '<h2 class="ReportIssue-lead-title"><a class="ReportIssue-link" href="/topic/chipmaker-ceo" lang="en">',
    );
    expect(out).toContain(
      '<p class="ReportIssue-summary" lang="en">The board said after a two-day meeting',
    );
    expect(out).toContain(
      '<p class="ReportIssue-height"><span class="ReportIssue-height-note">Peak wave height</span>' +
        '<span class="ReportIssue-height-number">196</span></p>',
    );
  });

  test("the guide, when there is one, is before the lead: its headline, its paragraphs with the waves each is about, and who wrote it", () => {
    const out = html(alone("guide"));
    expect(out).toStartWith(
      '<section class="ReportIssue" aria-label="Weekly report, Nov 16 to Nov 22">' +
        '<article class="ReportIssue-guide"><p class="ReportIssue-kicker">' +
        '<strong class="ReportIssue-flag" data-guide="true">Guide</strong></p>' +
        '<h2 class="ReportIssue-guide-title" lang="en">A founder stays out, and agents meet their first limits</h2>',
    );
    expect(out.indexOf("ReportIssue-guide")).toBeLessThan(out.indexOf("ReportIssue-lead"));
    expect(count(out, '<div class="ReportIssue-paragraph">')).toBe(3);
    // The waves a paragraph is about are links under it; a paragraph with none has no list.
    expect(count(out, '<ul class="ReportIssue-cites" aria-label="About">')).toBe(2);
    expect(count(out, '<a class="ReportIssue-cite"')).toBe(4);
    expect(out).toContain(
      '<a class="ReportIssue-cite" href="/topic/ai-lab-sued-over-agents" lang="en">AI lab sued over agents</a>',
    );
    expect(out).toContain('<p class="ReportIssue-guide-note">Written by a model from');
    expect(html(state("default"))).not.toContain("ReportIssue-guide");
  });

  test("three highlights at most, then each section's waves as items: the peak, the title, the summary it has, one line of facts", () => {
    const base = state("default");
    const out = html(base);
    expect(count(out, '<li class="ReportIssue-highlight">')).toBe(3);
    expect(count(out, '<li class="ReportIssue-item">')).toBe(5);
    const more = html({
      ...base,
      highlights: {
        title: "Highlights",
        items: [...(base.highlights?.items ?? []), ...(base.sections[0]?.items ?? [])],
      },
    });
    const block = more.slice(more.indexOf('<ul class="ReportIssue-highlights">'));
    expect(count(block.slice(0, block.indexOf("</ul>")), 'ReportIssue-highlight"')).toBe(
      REPORT_HIGHLIGHTS,
    );
    expect(out).toContain(
      '<li class="ReportIssue-highlight"><div class="ReportIssue-item"><span class="ReportIssue-number" data-new="true">181</span>' +
        '<div class="ReportIssue-body"><h4 class="ReportIssue-item-title">' +
        '<a class="ReportIssue-link" href="/topic/ag-sues-agents" lang="en">',
    );
    expect(out).toContain(
      '<p class="ReportIssue-meta">Formed this week. 4 independent sources, 12 echoes</p>',
    );
    // A wave with no summary has none.
    expect(count(out, '<p class="ReportIssue-summary"')).toBe(1 + 3 + 3);
  });

  test("news images (owner, 2026-12-21): the lead's beside its words, a highlight's above it, one beside a guide paragraph, alternating sides", () => {
    const out = html(state("images"));
    expect(out).toContain(
      '<article class="ReportIssue-lead" data-image="true"><div class="ReportIssue-lead-image"><figure class="NewsImage">',
    );
    // The lead's image is on the first screen; the rest load lazily.
    expect(count(out, 'loading="eager"')).toBe(1);
    expect(count(out, '<li class="ReportIssue-highlight"><figure class="NewsImage">')).toBe(3);
    expect(count(out, '<div class="ReportIssue-paragraph" data-image="end">')).toBe(1);
    expect(count(out, '<div class="ReportIssue-paragraph" data-image="start">')).toBe(1);
    expect(count(out, '<div class="ReportIssue-paragraph">')).toBe(1);
    // A section's waves draw none.
    const sections = out.slice(out.indexOf('<div class="ReportIssue-sections">'));
    expect(sections).not.toContain("NewsImage");
    expect(html(state("default"))).not.toContain("NewsImage");
  });

  test("the index names every section and the briefs, each a link to its heading", () => {
    const out = html(state("default"));
    expect(out).toContain(
      '<nav class="ReportIssue-block" aria-label="Sections of this report">' +
        '<h2 class="ReportIssue-heading">In this report</h2><ul class="ReportIssue-contents">' +
        '<li><a class="ReportIssue-jump" href="#section-models">' +
        '<span class="ReportIssue-jump-name">Models</span><span class="ReportIssue-jump-count">2 waves</span></a></li>',
    );
    expect(count(out, 'class="ReportIssue-jump"')).toBe(3);
    for (const id of ["section-models", "section-agents", "section-briefs"]) {
      expect(out).toContain(`<h3 class="ReportIssue-section" id="${id}" tabindex="-1">`);
    }
    // One section and no briefs: nothing to choose between.
    expect(html(state("few"))).not.toContain("ReportIssue-contents");
  });

  test("the briefs are rows that are links", () => {
    const out = html(state("default"));
    expect(count(out, '<a class="ReportIssue-brief"')).toBe(4);
    expect(out).toContain(
      '<a class="ReportIssue-brief" href="/topic/robotaxi-two-cities">' +
        '<span class="ReportIssue-brief-number" data-new="true">63</span>',
    );
  });

  test("the past issues (owner, 2026-12-21): a column beside the report and a list to open above it, by month, this one marked", () => {
    const out = html(state("default"));
    expect(out).toStartWith(
      '<div class="ReportIssue-desk"><nav class="ReportIssue-shelf" aria-label="Past issues">' +
        '<h2 class="ReportIssue-shelf-title">Past issues</h2><div class="ReportIssue-shelf-groups">' +
        '<div class="ReportIssue-shelf-group"><h3 class="ReportIssue-shelf-month"><span>November 2026</span>' +
        '<span class="ReportIssue-shelf-count">3 issues</span></h3><ul class="ReportIssue-shelf-list">' +
        '<li><a class="ReportIssue-issue" href="/reports/weekly/2026-11-16" aria-current="page">' +
        '<span class="ReportIssue-issue-day">16<small class="ReportIssue-issue-note">to Nov 22</small></span>' +
        '<span class="ReportIssue-issue-title" lang="en">Chip maker\'s board',
    );
    // The same list, closed, at the top of the report for a phone.
    expect(out).toContain(
      '<section class="ReportIssue" aria-label="Weekly report, Nov 16 to Nov 22">' +
        '<details class="ReportIssue-drawer"><summary class="ReportIssue-toggle">Past issues · Nov 16 to Nov 22</summary>',
    );
    expect(count(out, 'href="/reports/weekly/2026-10-26"')).toBe(2);
    expect(count(out, 'aria-current="page"')).toBe(2);
  });

  test("the bar above the report links the issue before and the one after, each at its end", () => {
    const out = html(state("default"));
    expect(out).toContain(
      '<nav class="ReportIssue-pager" aria-label="The issues before and after">' +
        '<a class="ReportIssue-step" href="/reports/weekly/2026-11-09" rel="prev">' +
        '<span aria-hidden="true">‹</span> Previous: Nov 9 to Nov 15</a></nav>',
    );
    const later = html({
      ...alone("default"),
      pager: {
        label: "Around",
        later: { href: "/reports/weekly/2026-11-23", label: "Next: Nov 23 to Nov 29" },
      },
    });
    expect(later).toContain(
      '<nav class="ReportIssue-pager" aria-label="Around"><a class="ReportIssue-step" href="/reports/weekly/2026-11-23" rel="next" data-later="true">',
    );
    // Neither: no bar, and with no past issues no column.
    expect(html({ ...alone("default"), pager: { label: "Around" } })).not.toContain(
      "ReportIssue-pager",
    );
    expect(html(alone("default"))).toStartWith('<section class="ReportIssue"');
  });

  test("a quiet period is the lead alone", () => {
    const out = html(state("one"));
    expect(out).toContain("ReportIssue-lead");
    for (const gone of ["ReportIssue-block", "ReportIssue-summary", "ReportIssue-item"]) {
      expect({ gone, there: out.includes(gone) }).toEqual({ gone, there: false });
    }
  });

  test("text is escaped", () => {
    const base = state("default");
    const out = html({
      ...base,
      lead: { ...base.lead, title: { text: "<b>x</b>", lang: "en" } },
    });
    expect(out).toContain("&lt;b>x&lt;/b>");
    expect(out).not.toContain("<b>x</b>");
  });
});
