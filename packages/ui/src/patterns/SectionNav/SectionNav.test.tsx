/** @jsxImportSource preact */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import sectionNavStates from "./SectionNav.states.tsx";
import { SECTION_NAV_MORE, SectionNav, type SectionNavProps } from "./SectionNav.tsx";

const html = (p: SectionNavProps) =>
  renderDocument(<SectionNav {...p} />).replace("<!doctype html>", "");

function state(name: string): SectionNavProps {
  const props = sectionNavStates.states[name];
  if (props === undefined) throw new Error(`no state ${name}`);
  return props;
}

const count = (text: string, part: string) => text.split(part).length - 1;

describe("the front page's section bar (owner, 2026-12-20)", () => {
  test("a named navigation: one link per section, in the order given, to its place on the page", () => {
    const out = html(state("default"));
    expect(out).toStartWith(
      '<nav class="SectionNav" aria-label="Sections"><ul class="SectionNav-list">' +
        '<li class="SectionNav-item"><a class="SectionNav-link" href="#section-models">Models</a>',
    );
    expect(count(out, '<li class="SectionNav-item">')).toBe(8);
    expect(out.indexOf(">Models<")).toBeLessThan(out.indexOf(">Agents<"));
  });

  test("beside a name, a named button: a drop-down menu, shut, one open at a time", () => {
    const out = html(state("default"));
    expect(count(out, '<details class="SectionNav-menu" name="section-nav" data-menu>')).toBe(8);
    expect(out).toContain(
      '<summary class="SectionNav-toggle" aria-label="Models: show its waves">' +
        '<svg class="SectionNav-chevron" viewBox="0 0 12 8" aria-hidden="true">',
    );
    expect(out).not.toContain("data-menu open");
    // The catalog's state with one panel open.
    const open = html(state("open"));
    expect(count(open, '<details class="SectionNav-menu" name="section-nav" data-menu open>')).toBe(
      1,
    );
  });

  test("a panel: the section, its count and link; its tallest wave with summary and height; the next as rows", () => {
    const out = html(state("open"));
    expect(out).toContain(
      '<div class="SectionNav-panel"><div class="SectionNav-about">' +
        '<p class="SectionNav-name">Models</p><p class="SectionNav-count">3 waves</p>' +
        '<a class="SectionNav-all" href="#section-models">See this section</a></div>' +
        '<div class="SectionNav-lead"><p class="SectionNav-label">Tallest wave</p>' +
        '<p class="SectionNav-lead-title"><a class="SectionNav-lead-link" href="/topic/flagship-benchmarks" lang="en">',
    );
    expect(out).toContain('<p class="SectionNav-summary" lang="en">Independent benchmark runs');
    expect(out).toContain(
      '<p class="SectionNav-height"><span class="SectionNav-height-note">Wave height</span>' +
        '<span class="SectionNav-height-number">144</span></p>',
    );
    expect(out).toContain(
      '<div class="SectionNav-more"><p class="SectionNav-label">Also in this section</p>' +
        '<ul class="SectionNav-waves"><li><a class="SectionNav-wave" href="/topic/small-models">' +
        '<span class="SectionNav-number">61</span><span class="SectionNav-title" lang="en">',
    );
    // No summary given: none drawn. One wave: no rows.
    expect(html(state("default"))).not.toContain("SectionNav-summary");
    expect(html(state("one"))).not.toContain("SectionNav-more");
  });

  test("a panel lists at most five waves under its lead", () => {
    const many = state("many");
    const agents = many.sections[1];
    expect(agents?.waves.length).toBe(8);
    const out = html({ ...many, sections: agents === undefined ? [] : [agents] });
    expect(count(out, 'class="SectionNav-wave"')).toBe(SECTION_NAV_MORE);
    expect(SECTION_NAV_MORE).toBe(5);
    expect(out).not.toContain('href="/topic/agent-pricing"');
  });

  test("a wave formed today has a marked number; a height is shown whole", () => {
    const out = html(state("zh"));
    expect(out).toContain('<span class="SectionNav-height-number" data-new="true">171</span>');
    expect(out).toContain('<span class="SectionNav-number" data-new="true">151</span>');
    expect(out).toContain('<span class="SectionNav-height-number">144</span>');
    const base = state("one");
    const half = html({
      ...base,
      sections: base.sections.map((s) => ({
        ...s,
        waves: s.waves.map((w) => ({ ...w, height: 112.5 })),
      })),
    });
    expect(half).toContain(">113</span>");
    expect(half).not.toContain("112.5");
  });

  test("a section with no wave is a link with no button and no panel; no section, no bar", () => {
    const base = state("one");
    const out = html({ ...base, sections: base.sections.map((s) => ({ ...s, waves: [] })) });
    expect(out).toContain('<a class="SectionNav-link" href="#section-research">Research</a></li>');
    expect(out).not.toContain("SectionNav-menu");
    expect(html({ ...base, sections: [] })).not.toContain("SectionNav");
  });

  test("text is rendered as text, with no style attribute", () => {
    const base = state("one");
    const out = html({
      ...base,
      sections: base.sections.map((s) => ({ ...s, name: "<b>x</b>" })),
    });
    expect(out).toContain("&lt;b>x&lt;/b>");
    expect(out).not.toContain("style=");
  });
});
