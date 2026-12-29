/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument } from "../../runtime/index.ts";
import { OldIssues } from "./OldIssues.tsx";

function body(node: JSX.Element): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      {node}
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

describe("the archive before 1.0 (owner's prototype, 2026-12-29)", () => {
  test("the list of days: a month, each day's numeral, first title, the others and the count", () => {
    const html = body(
      <OldIssues
        back={{ href: "/reports", label: "Back" }}
        months={[
          {
            name: "November",
            days: [
              {
                href: "/archive/2026-11-28",
                day: "28",
                weekday: "Saturday",
                label: "Saturday, Nov 28",
                title: { text: "One <b>", lang: "en" },
                more: [{ text: "Two", lang: "zh" }],
                count: "2 topics",
              },
              {
                href: "/archive/2026-11-27",
                day: "27",
                weekday: "Friday",
                label: "Friday, Nov 27",
                more: [],
                count: "1 topic",
              },
            ],
          },
        ]}
      />,
    );
    expect(html).toContain('<h2 class="OldIssues-month-name">November</h2>');
    expect(html).toContain(
      '<a class="OldIssues-date" href="/archive/2026-11-28" aria-label="Saturday, Nov 28"><span class="OldIssues-number">28</span>',
    );
    expect(html).toContain(
      '<a class="OldIssues-lead" href="/archive/2026-11-28" lang="en">One &lt;b',
    );
    expect(html).toContain('<li class="OldIssues-more-item" lang="zh">Two</li>');
    expect(html).toContain('<span class="OldIssues-count">2 topics</span>');
    // A day with no title has no lead and no line of others.
    expect(html.split("OldIssues-lead").length - 1).toBe(1);
    expect(html.split('OldIssues-more"').length - 1).toBe(1);
    expect(html).not.toContain("OldIssues-head");
  });

  test("one day: the head, numbered entries over all its editions, the tag and the pager", () => {
    const entry = (slug: string, first: boolean) => ({
      href: `/topic/${slug}`,
      title: { text: slug, lang: "en" },
      ...(first ? { summary: { text: "A sentence.", lang: "en" } } : {}),
      tag: { text: first ? "First seen" : "Seen again", first },
    });
    const html = body(
      <OldIssues
        head={{
          back: { href: "/archive", label: "Before 1.0" },
          title: "Nov 28",
          note: "Saturday",
        }}
        lede="As it was."
        editions={[
          { name: "07:00", entries: [entry("a", true)] },
          { name: "19:00", entries: [entry("b", false)] },
        ]}
        pager={{
          label: "Other days",
          earlier: { href: "/archive/x", kicker: "Before", label: "Nov 27" },
        }}
      />,
    );
    expect(html).toContain('<h1 class="OldIssues-title">Nov 28</h1>');
    expect(html).toContain('<p class="OldIssues-lede">As it was.</p>');
    expect(html).toContain('<h2 class="OldIssues-edition-name">19:00</h2>');
    expect(html).toContain('<span class="OldIssues-rank" aria-hidden="true">2</span>');
    expect(html).toContain('<span class="OldIssues-tag" data-first>First seen</span>');
    expect(html).toContain('<span class="OldIssues-tag">Seen again</span>');
    expect(html.split("OldIssues-summary").length - 1).toBe(1);
    expect(html).toContain('<nav class="OldIssues-pager" aria-label="Other days">');
    expect(html).not.toContain("data-later");
  });

  test("a day with one edition does not name it", () => {
    const html = body(
      <OldIssues
        editions={[
          {
            name: "07:00",
            entries: [
              { href: "/t", title: { text: "T", lang: "en" }, tag: { text: "x", first: true } },
            ],
          },
        ]}
      />,
    );
    expect(html).not.toContain("OldIssues-edition-name");
  });
});
