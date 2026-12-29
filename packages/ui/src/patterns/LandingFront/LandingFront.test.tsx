/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument } from "../../runtime/index.ts";
import all from "./LandingFront.states.tsx";
import { LandingFront, type LandingFrontProps } from "./LandingFront.tsx";

function body(node: JSX.Element): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      {node}
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

const state = (name: string): LandingFrontProps => {
  const found = all.states[name];
  if (found === undefined) throw new Error(`no state ${name}`);
  return found as LandingFrontProps;
};

describe("the landing page's newspaper front page", () => {
  test("one h1, the banner; the parts in the page's order", () => {
    const html = body(<LandingFront {...state("default")} />);
    expect(html.match(/<h1/g)?.length).toBe(1);
    expect(html).toContain(
      '<h1 class="LandingFront-banner"><span>Catch waves</span><span>before they break</span></h1>',
    );
    const at = [
      "LandingFront-deck",
      "LandingFront-article",
      "LandingFront-wave",
      "LandingFront-news",
      "LandingFront-coupon",
      "LandingFront-sea",
      "LandingFront-notices",
      "LandingFront-index",
    ].map((part) => html.indexOf(`class="${part}"`));
    expect(at.every((i) => i > -1)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  test("the article's first button is the main action", () => {
    const html = body(<LandingFront {...state("default")} />);
    expect(html).toContain(
      '<a class="Button" href="https://ai-tech.example.org/" data-variant="solid">Open the AI and tech beat</a>',
    );
    expect(html).toContain(
      '<a class="Button" href="https://ai-tech.example.org/about#height">How height is computed</a>',
    );
  });

  test("the picture is a named figure with the wave's chart; a source's own headline keeps its language", () => {
    const html = body(<LandingFront {...state("default")} />);
    expect(html).toContain(
      '<figure class="LandingFront-wave" aria-label="The tallest wave right now, and its height over the last day">',
    );
    expect(html).toMatch(/<svg class="LandingFront-chart" viewBox="0 0 \d+ 170"/);
    expect(html).toContain('<p class="LandingFront-stamp" aria-hidden="true">Wave</p>');
    expect(html).toContain(`lang="fr">Un phare d'exemple rallumé</a>`);
  });

  test("a young wave's chart is narrower, and a wave with no height draws none", () => {
    const full = body(<LandingFront {...state("default")} />);
    const young = body(<LandingFront {...state("long")} />);
    const width = (html: string) =>
      Number(/LandingFront-chart" viewBox="0 0 (\d+)/.exec(html)?.[1]);
    expect(width(young)).toBeLessThan(width(full));
    const base = state("default");
    const flat = body(
      <LandingFront
        {...base}
        wave={{ ...(base.wave as NonNullable<LandingFrontProps["wave"]>), trend: [0] }}
      />,
    );
    expect(flat).not.toContain("LandingFront-chart");
  });

  test("without the board: no picture, news or sea report; the others take the middle", () => {
    const html = body(<LandingFront {...state("noBoard")} />);
    for (const part of ["LandingFront-wave", "LandingFront-news", "LandingFront-sea"])
      expect(html).not.toContain(`class="${part}"`);
    expect(html.match(/data-alone/g)?.length).toBe(3);
    // No form: the line and the feed.
    expect(html).not.toContain("<form");
    expect(html).toContain(
      '<a class="Button" href="https://ai-tech.example.org/feed.xml">Atom feed</a>',
    );
  });

  test("each notice has its code in a block a keyboard can scroll, and a copy button for it", () => {
    const html = body(<LandingFront {...state("default")} />);
    expect(
      html.match(/<section class="LandingFront-code" tabindex="0" aria-label="/g)?.length,
    ).toBe(3);
    expect(html).toContain("<code>bun install &amp;&amp; bun run local</code>");
    expect(html.match(/<bd-island name="CopyLink"/g)?.length).toBe(3);
  });

  test("the index marks a live beat and gives every row a note", () => {
    const html = body(<LandingFront {...state("default")} />);
    expect(html.match(/class="LandingFront-live"/g)?.length).toBe(1);
    expect(html.match(/class="LandingFront-row-note"/g)?.length).toBe(4);
  });

  test("text is escaped", () => {
    const base = state("default");
    const html = body(<LandingFront {...base} deck="a <b> & c" />);
    expect(html).toContain('<p class="LandingFront-deck">a &lt;b> &amp; c</p>');
  });
});
