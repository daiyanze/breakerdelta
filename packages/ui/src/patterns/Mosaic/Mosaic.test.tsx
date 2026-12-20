/** @jsxImportSource preact */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import mosaicStates from "./Mosaic.states.tsx";
import { MOSAIC_MORE_TILES, MOSAIC_TILES, Mosaic, type MosaicProps } from "./Mosaic.tsx";

const html = (p: MosaicProps) => renderDocument(<Mosaic {...p} />).replace("<!doctype html>", "");

function state(name: string): MosaicProps {
  const props = mosaicStates.states[name];
  if (props === undefined) throw new Error(`no state ${name}`);
  return props;
}

const count = (text: string, part: string) => text.split(part).length - 1;

describe("the front page's mosaic (owner, 2026-12-19)", () => {
  test("a named section; the lead is its first heading, with the flag, the kicker and the height at its foot", () => {
    const out = html(state("plain"));
    expect(out).toStartWith(
      '<section class="Mosaic" aria-label="Front page"><div class="Mosaic-grid">' +
        '<article class="Mosaic-lead" data-tone="up"><div class="Mosaic-lead-words"><p class="Mosaic-kicker">' +
        '<strong class="Mosaic-flag">Lead</strong><span>Tallest wave of the 14:00 edition</span></p>' +
        '<h2 class="Mosaic-lead-title"><a class="Mosaic-link" href="/topic/chipmaker-ceo" lang="en">',
    );
    expect(out).toContain(
      '<p class="Mosaic-height"><span class="Mosaic-height-note">Wave height, up 63% in 24 hours</span>' +
        '<span class="Mosaic-height-number">196</span></p>',
    );
    expect(count(out, "<h2")).toBe(1);
  });

  test("eleven tiles at most, in the order given: six wide with their line of sources, then single ones", () => {
    const base = state("plain");
    const extra = { ...base, stories: [...base.stories, ...base.stories] };
    const out = html(extra);
    expect(count(out, '<a class="Mosaic-link"')).toBe(MOSAIC_TILES);
    expect(count(out, 'data-size="wide"')).toBe(6);
    expect(count(out, 'data-size="single"')).toBe(4);
    expect(count(out, '<p class="Mosaic-meta">')).toBe(6);
    const hrefs = [...out.matchAll(/<a class="Mosaic-link" href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs.slice(1)).toEqual(base.stories.map((s) => s.href));
  });

  test("a tile's ground is its tone; a wave formed today has a red number", () => {
    const out = html(state("plain"));
    expect(out).toContain(
      '<article class="Mosaic-tile" data-size="wide" data-tone="new">' +
        '<p class="Mosaic-figures"><span class="Mosaic-number" data-new="true">181</span>' +
        '<span class="Mosaic-delta">New</span></p>',
    );
    expect(out).toContain(
      'data-tone="fading"><p class="Mosaic-figures"><span class="Mosaic-number">124</span>' +
        '<span class="Mosaic-delta">Down 22%</span></p>',
    );
    expect(html(state("newLead"))).toContain('<article class="Mosaic-lead" data-tone="new">');
  });

  test("the lead and the wide tiles carry the summary in its own language; a single tile and a wave with none do not", () => {
    const out = html(state("default"));
    expect(out).toContain(
      '<p class="Mosaic-summary" lang="en">The board said after a two-day meeting',
    );
    // The lead and three of the six wide tiles have one in this state; the seventh story's tile is single.
    expect(count(out, '<p class="Mosaic-summary"')).toBe(4);
    expect(out).not.toContain("Mosaic-sun");
  });

  test("a news image (ADR 0031): the lead's before its words, a wide tile's before its figures, hotlinked with no referrer, credited after the sources", () => {
    const out = html(state("default"));
    expect(out).toContain(
      '<article class="Mosaic-lead" data-tone="up" data-picture="true"><div class="Mosaic-picture">' +
        '<img class="Mosaic-image" src="data:image/svg+xml,',
    );
    expect(out).toContain(
      'alt width="1200" height="675" loading="eager" decoding="async" referrerpolicy="no-referrer"/></div>' +
        '<div class="Mosaic-lead-words">',
    );
    expect(out).toContain(
      '<p class="Mosaic-lead-meta"><span>6 independent sources, 31 echoes</span>' +
        '<a class="Mosaic-credit" href="https://techwire.example/story">Image: techwire.example</a></p>',
    );
    expect(out).toContain(
      '<article class="Mosaic-tile" data-size="wide" data-tone="new" data-picture="true">' +
        '<div class="Mosaic-picture"><img class="Mosaic-image"',
    );
    // The lead's loads at once; the five tiles' lazily. The fourth wide tile's wave has none.
    expect(count(out, 'loading="eager"')).toBe(1);
    const grid = out.slice(0, out.indexOf('<div class="Mosaic-more">'));
    expect(count(grid, 'loading="lazy"')).toBe(5);
    expect(count(grid, '<a class="Mosaic-credit"')).toBe(6);
    expect(out).toContain(
      '<article class="Mosaic-tile" data-size="wide" data-tone="up"><p class="Mosaic-figures">',
    );
  });

  test("a single tile draws no image, and a page that passes none has none", () => {
    const base = state("default");
    const lead = base.lead.image;
    if (lead === undefined) throw new Error("the default state's lead has an image");
    const out = html({ ...base, stories: base.stories.map((s) => ({ ...s, image: lead })) });
    // The lead and the six wide tiles; the four single tiles have none.
    const grid = out.slice(0, out.indexOf('<div class="Mosaic-more">'));
    expect(count(grid, '<img class="Mosaic-image"')).toBe(7);
    const plain = html(state("plain"));
    expect(plain).not.toContain("Mosaic-picture");
    expect(plain).not.toContain("<img");
    expect(plain).not.toContain("Mosaic-credit");
  });

  test("after the tiles, the first eight waves are small tiles when one has a news image, and the rest the list (owner, 2026-12-20)", () => {
    const out = html(state("default"));
    expect(count(out, '<article class="Mosaic-small"')).toBe(MOSAIC_MORE_TILES);
    expect(out).toContain(
      '<ol class="Mosaic-small-list"><li><article class="Mosaic-small" data-tone="fading" data-picture="true">' +
        '<div class="Mosaic-picture"><img class="Mosaic-image"',
    );
    expect(out).toContain(
      '<div class="Mosaic-small-words"><p class="Mosaic-figures"><span class="Mosaic-row-number">68</span>' +
        '<span class="Mosaic-delta">Down 9%</span></p><h4 class="Mosaic-small-title">' +
        '<a class="Mosaic-link" href="/topic/inference-outage" lang="en">Upstream inference outage: the post-mortem</a></h4>' +
        '<p class="Mosaic-small-credit"><a class="Mosaic-credit" href="https://wire.example/story">Image: wire.example</a></p>',
    );
    // The third has no image: a small tile of words.
    expect(out).toContain(
      '<article class="Mosaic-small" data-tone="up"><div class="Mosaic-small-words">',
    );
    // The waves after the eight are the list, numbered on from them.
    expect(out).toContain('<ol class="Mosaic-more-list" start="9">');
    expect(count(out, '<a class="Mosaic-row"')).toBe(3);
    // No image among the first eight: every row is in the list.
    const plain = html(state("plain"));
    expect(plain).not.toContain("Mosaic-small");
    expect(plain).toContain('<ol class="Mosaic-more-list"><li>');
  });

  test("the last tile is not a wave: the form, its button a newsstand with Delta on the roof, or the way to the whole ranking on a site with no email", () => {
    const out = html(state("plain"));
    expect(out).toContain('<div class="Mosaic-subscribe"><bd-island name="SubscribeForm"');
    // After the waves' tiles, and one tile only.
    expect(out.indexOf('<div class="Mosaic-subscribe">')).toBeGreaterThan(
      out.lastIndexOf('<article class="Mosaic-tile"'),
    );
    expect(out).not.toContain("Mosaic-whole");
    expect(out).not.toContain("NextEdition");
    // The stand's drawings come after the form, outside it: a click on the cat submits nothing.
    expect(out).toContain(
      '</bd-island><div class="Mosaic-stand" aria-hidden="true"><bd-island name="NewsstandCat" props="{}">',
    );
    expect(out).toContain(
      '<span class="Mosaic-stand-roof"></span><svg class="Mosaic-stand-awning"',
    );
    expect(count(out, '<path class="Mosaic-stripe')).toBe(8);
    expect(out).toContain('<span class="Mosaic-stand-foot" aria-hidden="true"></span></div>');
    expect(out).not.toContain("Mosaic-cat");
    const noMail = html(state("noMail"));
    expect(noMail).toContain(
      '<div class="Mosaic-whole"><h3 class="Mosaic-whole-title">' +
        '<a class="Mosaic-whole-link" href="/waves">See all of today’s waves</a></h3>',
    );
    expect(noMail).toContain(
      '<div class="Mosaic-cat" aria-hidden="true"><svg class="Mascot" viewBox="',
    );
    expect(count(noMail, 'data-mascot="delta"')).toBe(1);
    expect(noMail).not.toContain("Mosaic-stand");
  });

  test("a site that sends no email has no form; a first run has no ranking tile and no list", () => {
    const noMail = html(state("noMail"));
    expect(noMail).not.toContain("Mosaic-subscribe");
    expect(noMail).toContain('<div class="Mosaic-grid"><article');
    const first = html(state("first"));
    expect(first).not.toContain("Mosaic-whole");
    expect(first).not.toContain("Mosaic-more");
    expect(first).not.toContain("Mosaic-tile");
  });

  test("the waves after the tiles: a list whose rows are links, with the link to the whole ranking", () => {
    const out = html(state("plain"));
    expect(out).toContain(
      '<div class="Mosaic-more"><div class="Mosaic-more-head"><h3 class="Mosaic-more-title">8 more waves</h3>' +
        '<p class="Mosaic-more-note">By height, from rank 11.</p>' +
        '<a class="Mosaic-all" href="/waves">The whole ranking</a></div>',
    );
    expect(count(out, '<a class="Mosaic-row"')).toBe(8);
    expect(out).toContain(
      '<a class="Mosaic-row" href="/topic/robotaxi-two-cities"><span class="Mosaic-row-number" data-new="true">63</span>',
    );
  });

  test("text is text: markup in a headline is escaped", () => {
    const base = state("plain");
    const out = html({
      ...base,
      lead: { ...base.lead, title: { text: "<img src=x onerror=alert(1)>", lang: "en" } },
    });
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;img src=x onerror=alert(1)>");
  });
});
