/** @jsxImportSource preact */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import mosaicStates from "./Mosaic.states.tsx";
import { MOSAIC_TILES, Mosaic, type MosaicProps } from "./Mosaic.tsx";

const html = (p: MosaicProps) => renderDocument(<Mosaic {...p} />).replace("<!doctype html>", "");

function state(name: string): MosaicProps {
  const props = mosaicStates.states[name];
  if (props === undefined) throw new Error(`no state ${name}`);
  return props;
}

const count = (text: string, part: string) => text.split(part).length - 1;

describe("the front page's mosaic (owner, 2026-12-19)", () => {
  test("a named section; the lead is its first heading, with the flag, the kicker and the height at its foot", () => {
    const out = html(state("default"));
    expect(out).toStartWith(
      '<section class="Mosaic" aria-label="Front page"><div class="Mosaic-grid">' +
        '<article class="Mosaic-lead" data-tone="up"><p class="Mosaic-kicker">' +
        '<strong class="Mosaic-flag">Lead</strong><span>Tallest wave of the 14:00 edition</span></p>' +
        '<h2 class="Mosaic-lead-title"><a class="Mosaic-link" href="/topic/chipmaker-ceo" lang="en">',
    );
    expect(out).toContain(
      '<p class="Mosaic-height"><span class="Mosaic-height-note">Wave height, up 63% in 24 hours</span>' +
        '<span class="Mosaic-height-number">196</span></p>',
    );
    expect(count(out, "<h2")).toBe(1);
  });

  test("ten tiles at most, in the order given: five wide with their line of sources, then single ones", () => {
    const base = state("default");
    const extra = { ...base, stories: [...base.stories, ...base.stories] };
    const out = html(extra);
    expect(count(out, '<a class="Mosaic-link"')).toBe(MOSAIC_TILES);
    expect(count(out, 'data-size="wide"')).toBe(5);
    expect(count(out, 'data-size="single"')).toBe(4);
    expect(count(out, '<p class="Mosaic-meta">')).toBe(5);
    const hrefs = [...out.matchAll(/<a class="Mosaic-link" href="([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs.slice(1)).toEqual(base.stories.map((s) => s.href));
  });

  test("a tile's ground is its tone; a wave formed today has a red number", () => {
    const out = html(state("default"));
    expect(out).toContain(
      '<article class="Mosaic-tile" data-size="wide" data-tone="new" data-top="true">' +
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
    // The lead and three of the five wide tiles have one in this state.
    expect(count(out, '<p class="Mosaic-summary"')).toBe(4);
    expect(out).not.toContain("Mosaic-sun");
  });

  test("the last tile is not a wave: the form with Delta on a pile of papers, or the way to the whole ranking on a site with no email", () => {
    const out = html(state("default"));
    expect(out).toContain('<div class="Mosaic-subscribe"><bd-island name="SubscribeForm"');
    // After the waves' tiles, and one tile only.
    expect(out.indexOf('<div class="Mosaic-subscribe">')).toBeGreaterThan(
      out.lastIndexOf('<article class="Mosaic-tile"'),
    );
    expect(out).not.toContain("Mosaic-whole");
    expect(out).not.toContain("NextEdition");
    expect(out).toContain(
      '<div class="Mosaic-cat" aria-hidden="true"><svg class="Mascot" viewBox="',
    );
    expect(count(out, 'data-mascot="delta"')).toBe(1);
    const noMail = html(state("noMail"));
    expect(noMail).toContain(
      '<div class="Mosaic-whole"><h3 class="Mosaic-whole-title">' +
        '<a class="Mosaic-whole-link" href="/waves">See all of today’s waves</a></h3>',
    );
    expect(count(noMail, 'data-mascot="delta"')).toBe(1);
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
    const out = html(state("default"));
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
    const base = state("default");
    const out = html({
      ...base,
      lead: { ...base.lead, title: { text: "<img src=x onerror=alert(1)>", lang: "en" } },
    });
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;img src=x onerror=alert(1)>");
  });
});
