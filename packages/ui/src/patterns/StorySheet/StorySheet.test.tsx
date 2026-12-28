/** @jsxImportSource dicra */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicra/jsx-runtime";
import { Document, renderDocument } from "../../runtime/index.ts";
import { StorySheet, type StorySheetProps } from "./StorySheet.tsx";

function body(node: JSX.Element): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      {node}
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

const base: Omit<StorySheetProps, "children"> = {
  id: "t",
  kicker: { text: "Agents", href: "/section/agents" },
  title: { text: "Board <rules> out", lang: "en" },
  byline: "6 independent sources, 31 echoes",
  factsName: "The wave in figures",
  facts: [
    { label: "High water", value: "196, Nov 19" },
    { label: "Became a wave", value: "Nov 12" },
  ],
};

const { kicker: _kicker, ...plain } = base;

describe("a story's page as a newspaper sets it", () => {
  test("the section, the headline that names the article, and the line under it", () => {
    const html = body(
      <StorySheet {...base}>
        <p>Story.</p>
      </StorySheet>,
    );
    expect(html).toStartWith('<article class="StorySheet" aria-labelledby="t">');
    expect(html).toContain('<a class="StorySheet-section" href="/section/agents">Agents</a>');
    expect(html).toContain(
      '<h1 id="t" class="StorySheet-title" lang="en">Board &lt;rules> out</h1>' +
        '<p class="StorySheet-byline">6 independent sources, 31 echoes</p></header>',
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
  });

  test("the story in the wide column; the rail: its name, the facts in order, then the page's own", () => {
    const html = body(
      <StorySheet {...base} rail={<p>Next</p>}>
        <p>Story.</p>
      </StorySheet>,
    );
    expect(html).toContain('<div class="StorySheet-main"><p>Story.</p></div>');
    expect(html).toContain(
      '<aside class="StorySheet-rail" aria-label="The wave in figures">' +
        '<h2 class="StorySheet-name">The wave in figures</h2>',
    );
    expect(html).toContain(
      '<div class="StorySheet-fact"><dt>High water</dt><dd>196, Nov 19</dd></div>' +
        '<div class="StorySheet-fact"><dt>Became a wave</dt><dd>Nov 12</dd></div></dl><p>Next</p></aside>',
    );
  });

  test("a wave with no category has no section line", () => {
    const html = body(
      <StorySheet {...plain}>
        <p>Story.</p>
      </StorySheet>,
    );
    expect(html).not.toContain("StorySheet-kicker");
    expect(html).toContain('<header class="StorySheet-head"><h1');
  });
});
