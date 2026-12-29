/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument } from "../../runtime/index.ts";
import { FrontSheet, type FrontSheetProps, type FrontSheetStory } from "./FrontSheet.tsx";

function body(node: JSX.Element): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      {node}
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

const story = (n: number, more: Partial<FrontSheetStory> = {}): FrontSheetStory => ({
  href: `/topic/s${n}`,
  title: { text: `Story <${n}>`, lang: "en" },
  deck: { text: `Deck ${n}.`, lang: "en" },
  text: { paragraphs: [`First ${n}.`, `Second ${n}.`], lang: "en" },
  trend: [1, 4, 9, 12],
  meta: "6 sources, 31 echoes",
  ...more,
});

describe("a newspaper page of stories", () => {
  test("nothing with no story", () => {
    expect(body(<FrontSheet name="Front page" bands={[]} points={4} />)).toBe("");
  });

  test("bands of cells with their spans; a story is a headline link, its line and its text, escaped", () => {
    const html = body(
      <FrontSheet
        name="Front page"
        points={4}
        bands={[
          [
            { span: 4, stories: [{ story: story(1), role: "lead" }] },
            { span: 2, stories: [{ story: story(2), role: "main" }] },
          ],
        ]}
      />,
    );
    expect(html).toStartWith(
      '<section class="FrontSheet" aria-label="Front page"><div class="FrontSheet-band">',
    );
    expect(html).toContain(
      '<div class="FrontSheet-cell" data-span="4"><article class="FrontSheet-story" data-role="lead">',
    );
    expect(html).toContain(
      '<h2 class="FrontSheet-title" lang="en"><a class="FrontSheet-link" href="/topic/s1">Story &lt;1></a></h2>',
    );
    expect(html).toContain("<span>6 sources, 31 echoes</span>");
    expect(html).toContain('<svg class="WavePeek-area"');
    expect(html.match(/<article /g)?.length).toBe(2);
  });

  test("a lead's first sentence is its deck; a narrow story's opens its text", () => {
    const html = body(
      <FrontSheet
        name="N"
        points={4}
        bands={[
          [
            { span: 4, stories: [{ story: story(1), role: "lead" }] },
            { span: 2, stories: [{ story: story(2), role: "main" }] },
          ],
        ]}
      />,
    );
    expect(html).toContain('<p class="FrontSheet-deck" lang="en">Deck 1.</p>');
    expect(html).toContain(
      '<div class="FrontSheet-text" lang="en"><p>First 1.</p><p>Second 1.</p></div>',
    );
    expect(html).not.toContain('<p class="FrontSheet-deck" lang="en">Deck 2.</p>');
    expect(html).toContain(
      '<div class="FrontSheet-text" lang="en"><p>Deck 2.</p><p>First 2.</p><p>Second 2.</p></div>',
    );
  });

  test("a one-sentence summary is text, never a deck with nothing under it", () => {
    const { text: _none, ...short } = story(1);
    const html = body(
      <FrontSheet
        name="N"
        points={4}
        bands={[[{ span: 4, stories: [{ story: short, role: "lead" }] }]]}
      />,
    );
    expect(html).not.toContain("FrontSheet-deck");
    expect(html).toContain('<div class="FrontSheet-text" lang="en"><p>Deck 1.</p></div>');
  });

  test("a banner: the first story's headline across the sheet, and its cell without it", () => {
    const html = body(
      <FrontSheet
        name="N"
        banner
        points={4}
        bands={[[{ span: 4, stories: [{ story: story(1), role: "lead" }] }]]}
      />,
    );
    expect(html).toContain('<div class="FrontSheet-banner"><h2 class="FrontSheet-title"');
    expect(html.match(/FrontSheet-title/g)?.length).toBe(1);
    expect(html).toContain(
      '<article class="FrontSheet-story" data-role="lead"><div class="FrontSheet-body">',
    );
  });

  test("an image is whole in its frame, from the publisher with no referrer, its credit a link under it; a shorter story has none", () => {
    const image = {
      src: "https://img.example.com/a.jpg",
      width: 1200,
      height: 630,
      credit: { text: "Image: example.com", href: "https://example.com/a" },
    };
    const html = body(
      <FrontSheet
        name="N"
        points={4}
        bands={[
          [
            {
              span: 2,
              stories: [
                { story: story(1, { image }), role: "main" },
                { story: story(2, { image }), role: "sub" },
              ],
            },
          ],
        ]}
      />,
    );
    expect(html.match(/<img /g)?.length).toBe(1);
    expect(html).toContain(
      '<img class="FrontSheet-image" src="https://img.example.com/a.jpg" alt width="1200" height="630" loading="lazy" decoding="async" referrerpolicy="no-referrer">',
    );
    expect(html).toContain(
      '<figcaption class="FrontSheet-credit"><a class="FrontSheet-credit-link" href="https://example.com/a">Image: example.com</a></figcaption>',
    );
  });

  test("a long text in a wide module is marked for two columns; a new wave says so", () => {
    const html = body(
      <FrontSheet
        name="N"
        points={4}
        bands={[
          [{ span: 3, stories: [{ story: story(1, { fresh: "New" }), role: "main", columns: 2 }] }],
        ]}
      />,
    );
    expect(html).toContain('<div class="FrontSheet-body" data-columns>');
    expect(html).toContain('<span class="FrontSheet-fresh">New</span>');
  });

  test("a chart opens on its wave's echoes when the page says where to read them, else it only shows", () => {
    const peek = { api: "/api/v1/topics/s1", label: "Echoes in the wave “Story 1”" };
    const bands = (more: Partial<FrontSheetStory>): FrontSheetProps["bands"] => [
      [{ span: 4, stories: [{ story: story(1, more), role: "lead", columns: 1 }] }],
    ];
    const shared = {
      until: "2026-11-19T05:00:00Z",
      more: "{count} more",
      lang: "en",
      timeZone: "UTC",
    };
    const opens = body(<FrontSheet name="N" points={4} peek={shared} bands={bands({ peek })} />);
    expect(opens).toContain('<bd-island name="WavePeek"');
    expect(opens).toContain("/api/v1/topics/s1");
    // Without the page's part, or the story's, the chart is the still one.
    for (const html of [
      body(<FrontSheet name="N" points={4} bands={bands({ peek })} />),
      body(<FrontSheet name="N" points={4} peek={shared} bands={bands({})} />),
    ]) {
      expect(html).not.toContain("<bd-island");
      expect(html).toContain("<svg");
    }
  });

  test("the subscribe module is its cell; an empty cell without a form", () => {
    const bands = [
      [
        { span: 4 as const, stories: [{ story: story(1), role: "lead" as const }] },
        { span: 2 as const, stories: [], subscribe: true },
      ],
    ];
    const withForm = body(
      <FrontSheet
        name="N"
        points={4}
        bands={bands}
        subscribe={{
          id: "sheet-email",
          action: "/subscribe",
          label: "By email",
          placeholder: "you@example.com",
          button: "Subscribe",
          sending: "Sending",
          invalid: "Not an address",
        }}
      />,
    );
    expect(withForm).toContain(
      '<div class="FrontSheet-cell" data-span="2"><div class="FrontSheet-subscribe"><bd-island name="SubscribeForm"',
    );
    const without = body(<FrontSheet name="N" points={4} bands={bands} />);
    expect(without).toContain('<div class="FrontSheet-cell" data-span="2"></div>');
  });

  test("the briefs: a section's name and count, then a number, a title and one sentence each", () => {
    const html = body(
      <FrontSheet
        name="N"
        points={4}
        bands={[[{ span: 4, stories: [{ story: story(1), role: "lead" }] }]]}
        briefs={{
          title: "Briefs",
          note: "2 more",
          groups: [
            {
              name: "Models",
              count: "2 stories",
              rows: [
                {
                  href: "/topic/b1",
                  title: { text: "Brief <1>", lang: "en" },
                  height: 12,
                  summary: { text: "One sentence.", lang: "en" },
                },
                { href: "/topic/b2", title: { text: "Brief 2", lang: "ja" }, height: 9 },
              ],
            },
          ],
        }}
      />,
    );
    expect(html).toContain(
      '<h2 class="FrontSheet-briefs-title">Briefs</h2><span class="FrontSheet-briefs-note">2 more</span>',
    );
    expect(html).toContain(
      '<h3 class="FrontSheet-group-name">Models<span class="FrontSheet-group-count">2 stories</span></h3>',
    );
    expect(html).toContain(
      '<li class="FrontSheet-row"><span class="FrontSheet-number">12</span><div><a class="FrontSheet-row-link" href="/topic/b1" lang="en">Brief &lt;1></a><p class="FrontSheet-row-text" lang="en">One sentence.</p></div></li>',
    );
    expect(html).toContain(
      '<a class="FrontSheet-row-link" href="/topic/b2" lang="ja">Brief 2</a></div></li>',
    );
  });

  test("what the others wrote: under the text, a line a publisher with its own headline, and the way to all of them", () => {
    const wire = {
      title: "From the sources",
      items: [
        { source: "Gazette", title: { text: "A <b>", lang: "en" }, href: "https://example.com/a" },
        { source: "Post", title: { text: "B", lang: "ja" } },
      ],
      all: "All 31 reports",
    };
    const html = body(
      <FrontSheet
        name="Front page"
        points={4}
        bands={[[{ span: 4, stories: [{ story: story(1, { wire }), role: "lead" }] }]]}
      />,
    );
    expect(html).toContain(
      '<p>Second 1.</p><div class="FrontSheet-wire"><h3 class="FrontSheet-wire-title">From the sources</h3><ul class="FrontSheet-wire-list"><li class="FrontSheet-wire-item" lang="en"><b class="FrontSheet-wire-source">Gazette</b><a class="FrontSheet-wire-link" href="https://example.com/a">A &lt;b></a></li><li class="FrontSheet-wire-item" lang="ja"><b class="FrontSheet-wire-source">Post</b>B</li></ul><a class="FrontSheet-wire-all" href="/topic/s1">All 31 reports</a></div></div>',
    );
    expect(
      body(
        <FrontSheet
          name="F"
          points={4}
          bands={[[{ span: 4, stories: [{ story: story(1), role: "lead" }] }]]}
        />,
      ),
    ).not.toContain("FrontSheet-wire");
  });

  test("a section's head: its page number, its name as the page's heading, its count", () => {
    const html = body(
      <FrontSheet
        name="Models"
        heading={{ page: "Page 2", title: "Mod<els", note: "6 waves" }}
        points={4}
        bands={[[{ span: 4, stories: [{ story: story(1), role: "lead" }] }]]}
      />,
    );
    expect(html).toContain(
      '<section class="FrontSheet" aria-label="Models"><header class="FrontSheet-head"><span class="FrontSheet-head-note">Page 2</span><h1 class="FrontSheet-head-title">Mod&lt;els</h1><span class="FrontSheet-head-note">6 waves</span></header><div class="FrontSheet-band">',
    );
  });
});
