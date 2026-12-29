/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument, states } from "../../runtime/index.ts";
import { Band } from "./Band.tsx";

function renderToString(band: JSX.Element): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      {band}
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

describe("band markup", () => {
  test("a band is a section named by its rail heading", () => {
    const html = renderToString(
      <Band id="tide" name="Tide table" note="What formed.">
        <p>x</p>
      </Band>,
    );
    expect(html).toStartWith('<section class="Band" aria-labelledby="band-tide">');
    expect(html).toContain(
      '<div class="Band-rail"><h2 id="band-tide" class="Band-name">Tide table</h2>',
    );
    expect(html).toContain('<p class="Band-note">What formed.</p>');
    expect(html).toContain('<div class="Band-body"><p>x</p></div>');
  });

  test("name and note are text, children are elements", () => {
    const html = renderToString(
      <Band id="a" name="<b>" note="&">
        <em>ok</em>
      </Band>,
    );
    expect(html).toContain("&lt;b></h2>");
    expect(html).toContain('<p class="Band-note">&amp;</p>');
    expect(html).toContain("<em>ok</em>");
  });

  test("an anchor is the section's own id; without one the section has none (issue 132)", () => {
    expect(renderToString(<Band id="who" anchor="who" name="Who?" />)).toStartWith(
      '<section class="Band" id="who" aria-labelledby="band-who">',
    );
    expect(renderToString(<Band id="a" name="A" />)).toStartWith(
      '<section class="Band" aria-labelledby="band-a">',
    );
  });

  test("no note, no empty paragraph", () => {
    expect(renderToString(<Band id="a" name="A" />)).not.toContain("Band-note");
  });

  test("a link comes after the content, and marks the band", () => {
    const html = renderToString(
      <Band id="a" name="A" link={{ href: "/record", text: "Open the track record" }}>
        <p>x</p>
      </Band>,
    );
    expect(html).toStartWith('<section class="Band" aria-labelledby="band-a" data-link>');
    expect(html).toEndWith(
      '<div class="Band-body"><p>x</p></div><a class="Band-link" href="/record">Open the track record</a></section>',
    );
    expect(renderToString(<Band id="a" name="A" />)).not.toContain("data-link");
  });

  test("the rail's own content follows the note, inside the rail, issue 122", () => {
    const html = renderToString(
      <Band id="a" name="A" note="N" rail={<a href="/x">More</a>}>
        <p>x</p>
      </Band>,
    );
    expect(html).toContain(
      '<div class="Band-rail"><h2 id="band-a" class="Band-name">A</h2><p class="Band-note">N</p><a href="/x">More</a></div><div class="Band-body">',
    );
  });
});

describe("band states", () => {
  test("no band has a rule above it, a strip of another colour behind it or a wave for an edge (owner, 2026-12-19)", async () => {
    const html = renderToString(
      <Band id="beats" anchor="beats" name="Beats">
        <p>x</p>
      </Band>,
    );
    expect(html).toStartWith('<section class="Band" id="beats" aria-labelledby="band-beats">');
    const css = await Bun.file(`${import.meta.dir}/Band.css`).text();
    expect(css).not.toContain("border-top");
    expect(css).not.toContain("Band-sea");
    expect(css).not.toContain("wave-edge");
    expect(css).not.toContain("nth-child");
  });

  test("a state with a prop the band does not take is a compile error", () => {
    // @ts-expect-error `variant` is not a Band prop (NoInfer, ADR 0020 section 3).
    const wrong = states(Band, { x: { id: "a", name: "A", variant: "solid" } });
    expect(Object.keys(wrong.states)).toEqual(["x"]);
  });
});
