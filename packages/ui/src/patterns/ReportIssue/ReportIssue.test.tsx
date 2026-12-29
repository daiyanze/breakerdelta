/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import reportIssueStates from "./ReportIssue.states.tsx";
import { REPORT_OTHERS, ReportIssue, type ReportIssueProps } from "./ReportIssue.tsx";

const html = (p: ReportIssueProps) =>
  renderDocument(<ReportIssue {...p} />).replace("<!doctype html>", "");

function state(name: string): ReportIssueProps {
  const props = reportIssueStates.states[name];
  if (props === undefined) throw new Error(`no state ${name}`);
  return props;
}

const count = (text: string, part: string) => text.split(part).length - 1;

describe("a report's page (owner, 2026-12-22)", () => {
  test("the kinds, the current one marked; the article named by its headline, under its period", () => {
    const out = html(state("default"));
    expect(out).toContain(
      '<nav class="ReportIssue-kinds" aria-label="Report">' +
        '<a class="ReportIssue-kind" href="/reports/daily/2026-11-19" aria-current="page">Daily</a>' +
        '<a class="ReportIssue-kind" href="/reports/weekly">Weekly</a>',
    );
    expect(out).toContain(
      '<article class="ReportIssue-body" aria-labelledby="report"><p class="ReportIssue-period">Thu, Nov 19</p>' +
        '<h1 class="ReportIssue-title" id="report" lang="en">A founder stays out',
    );
  });

  test("the past issues: a column and a list to open, each its period and its lead's title, this one marked", () => {
    const out = html(state("default"));
    expect(out).toContain('<nav class="ReportIssue-shelf" aria-label="Past issues">');
    expect(out).toContain(
      '<details class="ReportIssue-drawer"><summary class="ReportIssue-toggle">Past issues</summary>',
    );
    expect(count(out, '<a class="ReportIssue-issue"')).toBe(8);
    expect(
      count(out, 'href="/reports/daily/2026-11-19" aria-current="page"><strong>Nov 19</strong>'),
    ).toBe(2);
    // An issue whose lead is gone is its period alone.
    expect(out).toContain('href="/reports/daily/2026-11-16"><strong>Nov 16</strong></a>');
    expect(html(state("one"))).not.toContain("ReportIssue-shelf");
  });

  test("each paragraph has the waves it is about: the number, the title, its last day as an area", () => {
    const out = html(state("default"));
    expect(count(out, '<div class="ReportIssue-part">')).toBe(3);
    expect(
      count(out, '<ul class="ReportIssue-waves" aria-label="The waves this paragraph is about">'),
    ).toBe(3);
    expect(out).toContain(
      '<a class="ReportIssue-wave" href="/topic/chipmaker-ceo"><span class="ReportIssue-number">196</span>' +
        '<span class="ReportIssue-wave-title" lang="en">Founder CEO is out</span><span class="ReportIssue-area"><svg class="WavePeek-area"',
    );
    // The other waves have no chart.
    expect(count(out, '<svg class="WavePeek-area"')).toBe(6);
    expect(out).toContain('<p class="ReportIssue-note">Written by AI');
  });

  test("the image is beside the first paragraph, whole, credited under it, with no referrer; its waves go under the words", () => {
    const out = html(state("image"));
    expect(count(out, "<img")).toBe(1);
    expect(out).toContain('referrerpolicy="no-referrer"');
    expect(out).toContain(
      '<figcaption><a class="ReportIssue-credit" href="https://news.example/a">Image: news.example</a>',
    );
    const first = out.slice(out.indexOf("ReportIssue-words"), out.indexOf("<figure"));
    expect(first).toContain('<ul class="ReportIssue-waves"');
    expect(html(state("default"))).not.toContain("<img");
  });

  test("the other waves: at most so many before a button that opens the rest", () => {
    const out = html(state("many"));
    const [shown = "", rest = ""] = out.split('<details class="ReportIssue-rest">');
    expect(count(shown, 'href="/topic/other-')).toBe(REPORT_OTHERS);
    expect(count(rest, 'href="/topic/other-')).toBe(27 - REPORT_OTHERS);
    expect(html(state("default"))).not.toContain("ReportIssue-rest");
  });

  test("the new launches link out, with no number", () => {
    const out = html(state("launches"));
    expect(out).toContain(
      '<h2 class="ReportIssue-heading" id="report-launches" tabindex="-1">New launches</h2>',
    );
    expect(out).toContain(
      '<a class="ReportIssue-link" href="https://example.com/launch/notes-app" lang="en">',
    );
    expect(out).toContain(
      '<a class="ReportIssue-became" href="/topic/tiny-coding-agent">Became a wave</a>',
    );
  });

  test("the issues before and after, each at its end; neither, no line", () => {
    const base = state("default");
    const out = html({
      ...base,
      pager: {
        label: "Around",
        earlier: { href: "/reports/daily/2026-11-18", label: "Previous" },
        later: { href: "/reports/daily/2026-11-20", label: "Next" },
      },
    });
    expect(out).toContain(
      '<nav class="ReportIssue-pager" aria-label="Around">' +
        '<a class="ReportIssue-step" href="/reports/daily/2026-11-18" rel="prev">Previous</a>' +
        '<a class="ReportIssue-step" href="/reports/daily/2026-11-20" rel="next" data-later="true">Next</a></nav>',
    );
    expect(html({ ...base, pager: { label: "Around" } })).not.toContain("ReportIssue-pager");
  });

  test("a quiet period is its one wave", () => {
    const out = html(state("one"));
    expect(count(out, '<a class="ReportIssue-wave"')).toBe(1);
    for (const gone of ["ReportIssue-text", "ReportIssue-note", "ReportIssue-block"]) {
      expect({ gone, there: out.includes(gone) }).toEqual({ gone, there: false });
    }
  });

  test("text is escaped", () => {
    const out = html({ ...state("default"), title: { text: "<b>x</b>", lang: "en" } });
    expect(out).toContain("&lt;b>x&lt;/b>");
    expect(out).not.toContain("<b>x</b>");
  });
});
