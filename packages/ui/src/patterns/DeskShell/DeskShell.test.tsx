/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import { Document, renderDocument } from "../../runtime/index.ts";
import { DeskShell } from "./DeskShell.tsx";

const html = renderDocument(
  <Document lang="en" title="T" skip="Skip">
    <DeskShell
      name="Site"
      sub="the desk"
      menu="Menu"
      path="/admin/b"
      links={[
        { href: "/admin/a", label: "A", badge: "3" },
        { title: "Group", links: [{ href: "/admin/b", label: "B" }] },
      ]}
      tools={<span>tools</span>}
      foot={<span>foot</span>}
      title="Page B"
      note="What it does"
    >
      <p>content</p>
    </DeskShell>
  </Document>,
);

describe("the desk's frame", () => {
  test("links at the side, one marked as open, a count after a link", () => {
    expect(html).toContain('<nav aria-label="the desk">');
    expect(html.match(/aria-current="page"/g)?.length).toBe(1);
    expect(html).toMatch(/href="\/admin\/b" aria-current="page"/);
    expect(html).toContain("<small>3</small>");
    expect(html).toContain('<span class="shell-title">Group</span>');
  });

  test("one main element, which holds what the skip link leads to", () => {
    expect(html.match(/<main\b/g)?.length).toBe(1);
    expect(html).toContain('href="#main"');
    expect(html).toMatch(/<main[^>]*><div class="DeskShell-page stack" id="main" tabindex="-1">/);
    expect(html).toContain("<h1>Page B</h1>");
  });

  test("the menu button opens the side, and one island makes the side a panel on a phone", () => {
    expect(html).toContain('popovertarget="shell-side"');
    expect(html.match(/<bd-island name="[^"]+"/g)).toEqual(['<bd-island name="DeskSide"']);
    expect(html).not.toContain("style=");
  });
});
