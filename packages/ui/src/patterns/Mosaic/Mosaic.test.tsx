/** @jsxImportSource preact */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import mosaicStates from "./Mosaic.states.tsx";
import { Mosaic, type MosaicProps } from "./Mosaic.tsx";

const html = (p: MosaicProps) => renderDocument(<Mosaic {...p} />).replace("<!doctype html>", "");

function state(name: string): MosaicProps {
  const props = mosaicStates.states[name];
  if (props === undefined) throw new Error(`no state ${name}`);
  return props;
}

const count = (text: string, part: string) => text.split(part).length - 1;

describe("the front page's news (owner, 2026-12-22)", () => {
  test("a named section; the lead is its first heading, then its number, its chart and how it moved", () => {
    const out = html(state("plain"));
    expect(out).toStartWith(
      '<section class="Mosaic" aria-label="Front page"><article class="Mosaic-lead">' +
        '<div class="Mosaic-lead-words"><h2 class="Mosaic-lead-title">' +
        '<a class="Mosaic-link" href="/topic/chipmaker-ceo" lang="en">',
    );
    expect(out).toContain(
      '<div class="Mosaic-height"><span class="Mosaic-height-number">196</span>' +
        '<svg class="WavePeek-area" viewBox="0 0 200 56" aria-hidden="true"><path class="WavePeek-water" d="M0,',
    );
    expect(out).toContain('<span class="Mosaic-height-note">Up 63% in 24 hours</span></div>');
    expect(html(state("past"))).toContain(
      '<p class="Mosaic-kicker">Tallest wave of the 11:00 edition, Nov 19</p><h2',
    );
  });

  test("the stories in the order given, each a number, a chart, a headline and a short line", () => {
    const out = html(state("plain"));
    expect(out).toContain('<h2 class="Mosaic-name">Rising now</h2><div class="Mosaic-grid">');
    const hrefs = [
      ...out.matchAll(/<h3 class="Mosaic-title"><a class="Mosaic-link" href="([^"]+)"/g),
    ];
    expect(hrefs.map((m) => m[1])).toEqual(state("plain").stories.map((s) => s.href));
    expect(count(out, '<svg class="WavePeek-area"')).toBe(6);
    expect(out).toContain('<p class="Mosaic-meta"><span>4 sources, up 118%</span></p>');
    // One of the five has no summary; the lead has one.
    expect(count(out, '<p class="Mosaic-summary"')).toBe(5);
  });

  test("a chart opens on its wave's echoes only when the page says where they are read", () => {
    const base = state("plain");
    expect(html(base)).not.toContain('name="WavePeek"');
    const peek = {
      until: "2026-11-19T05:00:00Z",
      more: "{count} more",
      lang: "en",
      timeZone: "UTC",
    };
    const lead = { ...base.lead, peek: { api: "/api/v1/topics/x", label: "Echoes in x" } };
    const out = html({ ...base, lead, peek });
    expect(count(out, '<bd-island name="WavePeek"')).toBe(1);
    expect(out).toContain('aria-expanded="false" aria-label="Echoes in x"');
  });

  test("a news image (ADR 0031): hotlinked with no referrer, whole, credited after the line; the lead's at once, the others lazily", () => {
    const out = html(state("default"));
    expect(out).toContain('<article class="Mosaic-lead" data-picture="true">');
    expect(count(out, 'loading="eager" decoding="async" referrerpolicy="no-referrer"')).toBe(1);
    expect(count(out, 'loading="lazy" decoding="async" referrerpolicy="no-referrer"')).toBe(3);
    expect(out).toContain(
      '<p class="Mosaic-meta"><span>6 sources</span>' +
        '<a class="Mosaic-credit" href="https://techwire.example/story">Image: techwire.example</a></p>',
    );
    // A wave with none has no frame and no picture of ours.
    expect(count(out, '<article class="Mosaic-story">')).toBe(2);
    const plain = html(state("plain"));
    for (const gone of ["Mosaic-picture", "<img", "Mosaic-credit"]) {
      expect(plain).not.toContain(gone);
    }
  });

  test("the grid's last tile is the form, its button a newsstand with Delta on the roof, outside the form", () => {
    const out = html(state("plain"));
    expect(out.indexOf('<div class="Mosaic-subscribe">')).toBeGreaterThan(
      out.lastIndexOf('<article class="Mosaic-story"'),
    );
    expect(out).toContain(
      '</bd-island><div class="Mosaic-stand" aria-hidden="true"><bd-island name="NewsstandCat" props="{}">',
    );
    expect(count(out, '<path class="Mosaic-stripe')).toBe(8);
    expect(html(state("noMail"))).not.toContain("Mosaic-subscribe");
  });

  test("rows and the link to every wave under the stories; one wave is the lead and the form", () => {
    const out = html(state("plain"));
    expect(out).toContain(
      '<a class="Mosaic-row" href="/topic/robotaxi-two-cities"><span class="Mosaic-row-number">63</span>',
    );
    expect(out).toEndWith(
      '<p class="Mosaic-end"><a class="Mosaic-all" href="/waves">See all 16 waves</a></p></section>',
    );
    const first = html(state("first"));
    for (const gone of ["Mosaic-name", "Mosaic-story", "Mosaic-rows"]) {
      expect(first).not.toContain(gone);
    }
    expect(first).toContain("Mosaic-subscribe");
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
