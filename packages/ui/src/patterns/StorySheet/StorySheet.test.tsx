/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicranum/jsx-runtime";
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
        '<section class="StorySheet-block"><h2 class="StorySheet-name">The wave in figures</h2>',
    );
    expect(html).toContain(
      '<div class="StorySheet-fact"><dt>High water</dt><dd>196, Nov 19</dd></div>' +
        '<div class="StorySheet-fact"><dt>Became a wave</dt><dd>Nov 12</dd></div></dl></section><p>Next</p></aside>',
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

  test("the section's line with the way back, and the summary's first sentence under the headline", () => {
    const html = body(
      <StorySheet
        {...base}
        back={{ text: "Back to the front page", href: "/" }}
        deck={{ text: "The board says <no>.", lang: "en" }}
      >
        <p>Story.</p>
      </StorySheet>,
    );
    expect(html).toContain(
      '<p class="StorySheet-kicker"><a class="StorySheet-section" href="/section/agents">Agents</a>' +
        '<a class="StorySheet-section" href="/">Back to the front page</a></p>',
    );
    expect(html).toContain(
      '</h1><p class="StorySheet-deck" lang="en">The board says &lt;no>.</p><p class="StorySheet-byline">',
    );
  });

  test("what each source wrote: a day a list, a row its time, source and words; the rest behind one button", () => {
    const row = (n: number, href?: string) => ({
      time: `0${n}:10`,
      source: `Source ${n}`,
      title: { text: `Headline ${n}`, lang: "en" },
      ...(href === undefined ? {} : { href }),
    });
    const html = body(
      <StorySheet
        {...base}
        reports={{
          name: "From the sources",
          days: [
            {
              day: "Thursday, Nov 12",
              rows: [{ ...row(1, "https://a.example/1"), tag: "First" }, row(2)],
            },
          ],
          rest: { all: "See all 3 reports", days: [{ day: "Friday, Nov 13", rows: [row(3)] }] },
        }}
      >
        <p>Story.</p>
      </StorySheet>,
    );
    expect(html).toContain(
      '<section class="StorySheet-wire" aria-labelledby="t-reports"><h2 class="StorySheet-name" id="t-reports">From the sources</h2>',
    );
    expect(html).toContain(
      '<h3 class="StorySheet-date">Thursday, Nov 12</h3><ol class="StorySheet-reports">' +
        '<li class="StorySheet-report"><span class="StorySheet-time">01:10</span>' +
        '<span class="StorySheet-source">Source 1<span class="StorySheet-tag">First</span></span>' +
        '<span class="StorySheet-words" lang="en"><a class="StorySheet-report-link" href="https://a.example/1">Headline 1</a></span></li>',
    );
    // An echo with no address is its words alone.
    expect(html).toContain('<span class="StorySheet-words" lang="en">Headline 2</span>');
    expect(html).toContain(
      '<details class="StorySheet-rest"><summary class="StorySheet-all">See all 3 reports</summary>',
    );
    expect(html.indexOf("Headline 3")).toBeGreaterThan(html.indexOf("<details"));
  });

  test("the rail in order: the chart, the facts, who was first, the sources, the section's others", () => {
    const html = body(
      <StorySheet
        {...base}
        chart={{
          name: "Wave height",
          heights: [0, 4, 9, 6],
          echoes: [0, 0.5, 1],
          from: "Nov 12",
          to: "Nov 19",
        }}
        first={{
          name: "Who reported first",
          rows: [{ source: "Source 1", when: "Nov 12 at 16:40" }],
        }}
        sources={{
          name: "Where the echoes came from",
          rows: [{ source: "Source 1", count: "9", share: 1 }],
        }}
        same={{
          name: "Also in this section",
          items: [{ href: "/topic/a", title: { text: "Another", lang: "en" }, note: "Height 12" }],
        }}
      >
        <p>Story.</p>
      </StorySheet>,
    );
    expect([...html.matchAll(/<h2 class="StorySheet-name">([^<]+)</g)].map((m) => m[1])).toEqual([
      "Wave height",
      "The wave in figures",
      "Who reported first",
      "Where the echoes came from",
      "Also in this section",
    ]);
    expect(html.match(/<rect class="StorySheet-chart-echo"/g)).toHaveLength(3);
    expect(html).toContain('<a class="StorySheet-same-link" href="/topic/a" lang="en">Another</a>');
    // One height is no line; no echoes, no bars.
    const one = body(
      <StorySheet
        {...base}
        chart={{ name: "Wave height", heights: [4], echoes: [], from: "a", to: "b" }}
      >
        <p>Story.</p>
      </StorySheet>,
    );
    expect(one).not.toContain("StorySheet-chart");
  });

  test("the chart tells a run's height and time under a pointer: an island, with the line to fill", () => {
    const html = body(
      <StorySheet
        {...base}
        chart={{
          name: "Wave height",
          heights: [0, 4, 9],
          echoes: [],
          from: "Nov 12",
          to: "Nov 19",
          times: ["Nov 12 at 16:00", "Nov 15 at 09:00", "Nov 19 at 14:00"],
          told: "Height {height}, {time}",
        }}
      >
        <p>Story.</p>
      </StorySheet>,
    );
    expect(html).toContain('<bd-island name="StoryChart"');
    expect(html).toContain(
      '<div class="StorySheet-plot" role="group" aria-label="Wave height" tabindex="0">',
    );
    // Nothing is told until a run is pointed at.
    expect(html).toContain('<p class="StorySheet-told" aria-live="polite">');
    expect(html).not.toContain("Height 9");
    expect(html).not.toContain("StorySheet-chart-mark");
  });

  test("the stories before and after it, under everything; none, no row", () => {
    const step = (label: string, href: string) => ({
      label,
      href,
      title: { text: label, lang: "en" },
    });
    const html = body(
      <StorySheet {...base} pager={{ next: step("Next story", "/topic/n") }}>
        <p>Story.</p>
      </StorySheet>,
    );
    expect(html.match(/<a class="StorySheet-step"/g)).toHaveLength(1);
    expect(html).toContain('href="/topic/n"');
    const none = body(
      <StorySheet {...base} pager={{}}>
        <p>Story.</p>
      </StorySheet>,
    );
    expect(none).not.toContain("StorySheet-pager");
  });
});
