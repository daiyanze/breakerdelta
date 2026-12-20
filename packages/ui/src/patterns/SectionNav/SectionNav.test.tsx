/** @jsxImportSource preact */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import sectionNavStates from "./SectionNav.states.tsx";
import { SECTION_NAV_WAVES, SectionNav, type SectionNavProps } from "./SectionNav.tsx";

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
        '<li class="SectionNav-item"><a class="SectionNav-link" href="#section-models">Models<svg',
    );
    expect(count(out, '<li class="SectionNav-item">')).toBe(8);
    expect(out.indexOf(">Models<")).toBeLessThan(out.indexOf(">Agents<"));
  });

  test("a section's panel: its name, its count, the link to its place and its waves as links", () => {
    const out = html(state("default"));
    expect(count(out, '<div class="SectionNav-panel">')).toBe(8);
    expect(out).toContain(
      '<div class="SectionNav-panel"><div class="SectionNav-about">' +
        '<p class="SectionNav-name">Models</p><p class="SectionNav-count">3 waves</p>' +
        '<a class="SectionNav-all" href="#section-models">See this section</a></div>' +
        '<ul class="SectionNav-waves"><li><a class="SectionNav-wave" href="/topic/flagship-benchmarks">' +
        '<span class="SectionNav-number">144</span><span class="SectionNav-title" lang="en">',
    );
  });

  test("a panel shows at most six waves", () => {
    const many = state("many");
    const agents = many.sections[1];
    expect(agents?.waves.length).toBe(8);
    const out = html({ ...many, sections: agents === undefined ? [] : [agents] });
    expect(count(out, 'class="SectionNav-wave"')).toBe(SECTION_NAV_WAVES);
    expect(SECTION_NAV_WAVES).toBe(6);
    expect(out).not.toContain('href="/topic/agent-outage"');
  });

  test("a wave formed today has a marked number; a height is shown whole", () => {
    const out = html(state("zh"));
    expect(out).toContain('<span class="SectionNav-number" data-new="true">171</span>');
    expect(out).toContain('<span class="SectionNav-number">144</span>');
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

  test("a section with no wave is a link with no chevron and no panel; no section, no bar", () => {
    const base = state("one");
    const out = html({ ...base, sections: base.sections.map((s) => ({ ...s, waves: [] })) });
    expect(out).toContain('<a class="SectionNav-link" href="#section-research">Research</a></li>');
    expect(out).not.toContain("SectionNav-panel");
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
