/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { SourceGroup } from "@bd/contracts";
import { rawBody as body } from "../../testing/body.tsx";
import sourceTileStates from "./SourceTile.states.tsx";
import { kindOf, SOURCE_KINDS, type SourceKind, SourceTile } from "./SourceTile.tsx";
import { faviconLoaded } from "./tile.tsx";

describe("source tile markup", () => {
  test("without a favicon, plain markup: the tile and the name, no island", () => {
    const html = body(
      <SourceTile name="Hacker News" fill="solid" kind="forum" label="Started here" />,
    );
    expect(html).toStartWith('<span class="SourceTile" data-size="regular">');
    expect(html).not.toContain("bd-island");
    expect(html).not.toContain("<img");
    expect(html).toContain(
      '<span class="SourceTile-tile" data-fill="solid" role="img" aria-label="Started here">',
    );
    expect(html).toContain('data-kind="forum"');
    expect(html).toContain('<span class="SourceTile-name">Hacker News</span>');
  });

  test("without a label the tile is hidden from assistive technology", () => {
    const html = body(<SourceTile name="Reddit" fill="outline" kind="forum" size="small" />);
    expect(html).toContain('data-fill="outline" aria-hidden="true">');
    expect(html).toContain('data-size="small"');
    expect(html).not.toContain("role=");
  });

  test("the large tile says so, for its CSS (issue 136)", () => {
    const html = body(<SourceTile name="Official blogs" fill="solid" kind="press" size="large" />);
    expect(html).toStartWith('<span class="SourceTile" data-size="large">');
  });

  test("with a favicon, an island; the favicon starts not loaded, before the generic icon", () => {
    const html = body(
      <SourceTile name="A" fill="outline" kind="press" favicon="https://example.com/f.ico" />,
    );
    expect(html).toStartWith('<bd-island name="SourceTile"');
    const img = html.indexOf('<img class="SourceTile-favicon" src="https://example.com/f.ico"');
    expect(img).toBeGreaterThan(-1);
    expect(html.indexOf('class="SourceTile-glyph"')).toBeGreaterThan(img);
    expect(html).not.toContain("data-loaded");
    expect(html).not.toContain("loading=");
    expect(html).toContain('referrerpolicy="no-referrer"');
  });

  test("a favicon counts as loaded only when complete with a width", () => {
    expect(faviconLoaded(null)).toBe(false);
    expect(faviconLoaded({ complete: false, naturalWidth: 0 })).toBe(false);
    expect(faviconLoaded({ complete: false, naturalWidth: 32 })).toBe(false);
    expect(faviconLoaded({ complete: true, naturalWidth: 0 })).toBe(false);
    expect(faviconLoaded({ complete: true, naturalWidth: 32 })).toBe(true);
  });

  test("name and label are text", () => {
    const html = body(<SourceTile name="<b>" fill="solid" kind="code" label={'"x"'} />);
    expect(html).toContain('<span class="SourceTile-name">&lt;b></span>');
    expect(html).toContain('aria-label="&quot;x&quot;"');
  });

  test("each kind draws its own icon", () => {
    const drawn = SOURCE_KINDS.map((kind) => {
      const html = body(<SourceTile name="A" fill="outline" kind={kind} />);
      return html.slice(html.indexOf("<svg"), html.indexOf("</svg>"));
    });
    expect(new Set(drawn).size).toBe(SOURCE_KINDS.length);
  });

  test("every state renders a tile with its name", () => {
    for (const props of Object.values(sourceTileStates.states)) {
      expect(body(<SourceTile {...props} />)).toContain(
        `<span class="SourceTile-name">${props.name}</span>`,
      );
    }
  });
});

describe("kind of a source group", () => {
  test("every category has a kind, and the README's named ones their own icon", () => {
    const want: Record<SourceGroup["category"], SourceKind> = {
      lab_blog: "press",
      code_host: "code",
      forum: "forum",
      model_hub: "press",
      papers: "press",
      launches: "press",
      government: "press",
      key_accounts: "account",
      press: "press",
      search: "search",
      reference: "press",
      charts: "press",
    };
    for (const [category, kind] of Object.entries(want)) {
      expect({ category, kind: kindOf(category as SourceGroup["category"]) }).toEqual({
        category,
        kind,
      });
    }
  });
});
