/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument } from "../../runtime/index.ts";
import { unmarked } from "../../testing/html.ts";
import { FOOTER_SCENE } from "../../tokens/index.ts";
import footerStates from "./Footer.states.tsx";
import { Footer, type FooterProps, LAMP, SEA, SHORE, SHORE_LAMP } from "./Footer.tsx";

function body(node: JSX.Element): string {
  const html = unmarked(
    renderDocument(
      <Document lang="en" title="T">
        {node}
      </Document>,
    ),
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

function state(name: string): FooterProps {
  const s = footerStates.states[name];
  if (s === undefined) throw new Error(`no state ${name}`);
  return s;
}

const props = state("default");
// The footer's motion (the drift, the short beam's turn, the boat, reduced
// motion) is checked in `styles/styles.test.ts`.

describe("footer markup", () => {
  test("a footer landmark: the form, the named links, the drawing, the notes", () => {
    const html = body(<Footer {...props} />);
    expect(html).toStartWith('<footer class="Footer">');
    // The form is the SubscribeForm island (#145), with the footer's field id.
    expect(html).toContain('<div class="Footer-top"><bd-island name="SubscribeForm"');
    expect(html).toContain('<div class="Footer-scene"><svg class="Footer-decor"');
    expect(html).toContain('<form class="SubscribeForm-form" method="post" action="/subscribe">');
    const id =
      /<label class="SubscribeForm-label" for="([^"]+-email)">One email a day, with the new waves.<\/label>/.exec(
        html,
      )?.[1];
    expect(id).toBeDefined();
    expect(html).toContain(`id="${id}" name="email" type="email" autocomplete="email"`);
    expect(html).toContain('<button class="SubscribeForm-submit" type="submit">Subscribe</button>');
    expect(html).toContain('<nav class="Footer-nav" aria-label="Footer">');
    expect(html).toContain(
      'role="img" aria-label="Delta the cat and Breaker the gull sit on the rocks beside the lighthouse and look out over the sea"',
    );
    expect(html).toContain('<span class="Footer-note">Breaker Delta is open source.</span>');
  });

  test("the links stand in titled columns, each a list read downwards (owner, 2026-12-19)", () => {
    const html = body(<Footer {...props} />);
    expect(html).toContain(
      '<div class="Footer-brand"><p class="Footer-brand-name">Breaker Delta</p>' +
        '<p class="Footer-brand-line">News that independent sources agree on.</p></div>',
    );
    const titles = [...html.matchAll(/<h2 class="Footer-group-title" id="([^"]+)">([^<]+)<\/h2>/g)];
    expect(titles.map((m) => m[2])).toEqual(["Read", "Subscribe", "Data and open source", "About"]);
    // Each list is named by its title.
    for (const m of titles) expect(html).toContain(`aria-labelledby="${m[1]}"`);
    expect(html).toContain(
      '<ul class="Footer-group-list"><li><a class="Footer-link" href="/">Front page</a></li>' +
        '<li><a class="Footer-link" href="/waves">Ranking</a></li>',
    );
    expect(html).toContain(
      '<a class="Footer-link" href="https://github.com/daiyanze/breakerdelta">GitHub</a>',
    );
  });

  test("a column with no link is left out, and with no brand the columns stand alone", () => {
    const html = body(<Footer {...state("bare")} />);
    expect(html).not.toContain("Footer-brand");
    expect(html).not.toContain(">Subscribe</h2>");
    expect(html.match(/class="Footer-group"/g)).toHaveLength(3);
  });

  test("a link's rel is written when it has one", () => {
    const html = body(
      <Footer
        {...state("no-form")}
        columns={[
          {
            title: "Follow",
            links: [{ href: "https://social.example/@bd", label: "Mastodon", rel: "me" }],
          },
        ]}
      />,
    );
    expect(html).toContain(
      '<a class="Footer-link" href="https://social.example/@bd" rel="me">Mastodon</a>',
    );
  });

  test("no subscribe prop, no form", () => {
    const html = body(<Footer {...state("no-form")} />);
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<input");
    expect(html).toContain('<nav class="Footer-nav"');
  });

  test("an anchor is the id of the block with the form; left out, the block has none", () => {
    expect(body(<Footer {...state("default")} anchor="subscribe" />)).toContain(
      '<div class="Footer-top" id="subscribe">',
    );
    expect(body(<Footer {...state("default")} />)).toContain('<div class="Footer-top">');
  });

  test("a link in the bar comes after the notes, a link with its label (issue 155)", () => {
    const html = body(<Footer {...state("bar-link")} />);
    expect(html).toContain(
      '<div class="Footer-notes"><span class="Footer-note">© 2026 Breaker Delta</span>' +
        '<span class="Footer-note">Breaker Delta is open source.</span>' +
        '<a class="Footer-bar-link Footer-note" href="#cookie-choice">Cookie choice</a></div>',
    );
    expect(body(<Footer {...props} />)).not.toContain("Footer-bar-link");
  });

  test("text is text", () => {
    const html = body(<Footer {...props} notes={["<b>&"]} art={'"x"'} />);
    expect(html).toContain('<span class="Footer-note">&lt;b>&amp;</span>');
    expect(html).toContain('aria-label="&quot;x&quot;"');
  });

  test("two footers on one page, as in the catalog, give their fields different ids", () => {
    const html = body(
      <>
        <Footer {...props} />
        <Footer {...state("zh")} />
      </>,
    );
    const ids = [...html.matchAll(/ id="([^"]+-email)" name="email"/g)].map((m) => m[1]);
    const fors = [...html.matchAll(/ for="([^"]+-email)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(fors).toEqual(ids);
  });

  test("every state renders a footer", () => {
    for (const state of Object.values(footerStates.states)) {
      expect(body(<Footer {...state} />)).toStartWith('<footer class="Footer">');
    }
  });
});

const css = await Bun.file(`${import.meta.dir}/Footer.css`).text();
const px = (v: string) => Number.parseFloat(v);

describe("the words first, the picture last (owner, 2026-12-28)", () => {
  const html = body(<Footer {...props} />);

  test("no rule and no bar: the name and the form, the links, the notes, then the shore", () => {
    // Only the sister beats' tiles keep a rule, each over its own name.
    expect(css.split("  .Footer {")[1]).not.toContain("border");
    expect(html).not.toContain("data-rule");
    const order = [
      "Footer-text",
      "Footer-brand",
      "Footer-top",
      "Footer-nav",
      "Footer-notes",
      "Footer-scene",
      "Footer-sea",
      "Footer-shore",
    ];
    const at = order.map((c) => html.indexOf(`class="${c}"`));
    expect(at.every((i) => i > 0)).toBe(true);
    expect([...at].sort((x, y) => x - y)).toEqual(at);
    expect(html).toEndWith("</svg></div></footer>");
  });

  test("the reef's box and its two ends are the supplement's", () => {
    expect(html).toContain(
      `<svg class="Footer-shore" viewBox="0 0 ${SHORE.width} ${SHORE.height}" role="img" aria-label="${props.art}">`,
    );
    expect(px(FOOTER_SCENE.shoreWidth)).toBe(SHORE.width);
    expect(px(FOOTER_SCENE.shoreHeight)).toBe(SHORE.height);
    expect(px(FOOTER_SCENE.shoreStartRise)).toBe(SHORE.startRise);
    expect(px(FOOTER_SCENE.shoreEndRise)).toBe(SHORE.endRise);
    // The reef's outline starts and ends at those heights.
    const rock = /<path class="Footer-rock" d="M0 200V(\d+)L[^"]*L1440 (\d+)V200Z">/.exec(html);
    expect(rock?.slice(1).map(Number)).toEqual([
      SHORE.height - SHORE.startRise,
      SHORE.height - SHORE.endRise,
    ]);
  });

  test("the lamp in the drawing is where the beams start and where the supplement turns them", () => {
    // The shared lighthouse, moved and scaled onto the reef.
    const at =
      /<g transform="translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)"><rect class="Footer-stone/.exec(
        html,
      );
    expect(at).not.toBeNull();
    const [tx, ty, scale] = (at ?? []).slice(1).map(Number) as [number, number, number];
    expect(tx + LAMP.x * scale).toBeCloseTo(SHORE_LAMP.x, 5);
    expect(ty + LAMP.y * scale).toBeCloseTo(SHORE_LAMP.y, 5);
    expect(px(FOOTER_SCENE.lampX)).toBeCloseTo(SHORE_LAMP.x, 2);
    expect(px(FOOTER_SCENE.lampY)).toBeCloseTo(SHORE_LAMP.y, 2);
    const beams = [...html.matchAll(/<polygon points="([-\d.]+),([-\d.]+) /g)].slice(0, 2);
    expect(beams.map((m) => [Number(m[1]), Number(m[2])])).toEqual([
      [SHORE_LAMP.x, SHORE_LAMP.y],
      [SHORE_LAMP.x, SHORE_LAMP.y],
    ]);
    expect(css).toContain(
      "transform-origin: var(--footer-scene-lamp-x) var(--footer-scene-lamp-y);",
    );
  });

  test("Delta and Breaker sit on the ledge with no gap under them, and are not read out apart", () => {
    // Owner, 2026-12-28: no line of sea between a mascot and the rock.
    const seats = [
      ...html.matchAll(
        /<g class="Footer-watcher" transform="translate\(([-\d.]+) ([-\d.]+)\) scale\(([\d.]+)\)">/g,
      ),
    ];
    // Two awake for the day, two asleep for the night.
    expect(seats).toHaveLength(4);
    // The lowest point of each drawing, in its own units: the cat's body, the gull's feet,
    // the curled-up cat's tail, the roosting gull's belly.
    const foot = [108, 116.5, 78, 93.5];
    seats.forEach((m, i) => {
      const bottom = Number(m[2]) + (foot[i] ?? 0) * Number(m[3]);
      expect(bottom).toBeGreaterThan(SHORE.ledge);
      expect(bottom).toBeLessThan(SHORE.ledge + 3);
    });
    expect(html).not.toContain('data-mascot="');
  });

  test("the two watch the sea by day and sleep at night: each pair shows in one theme only", () => {
    // Owner, 2026-12-28: in the dark theme both are asleep.
    const day = html.slice(html.indexOf('<g mask="url(#Footer-by-day)">'));
    const night = html.slice(html.indexOf('<g mask="url(#Footer-by-night)">'));
    expect(day.length).toBeGreaterThan(night.length);
    expect(night.match(/class="Footer-watcher"/g)).toHaveLength(2);
    expect(night).toContain('class="Footer-zed"');
    expect(html).toContain('<mask id="Footer-by-day" class="Footer-mask"><rect class="Footer-day"');
    expect(html).toContain(
      '<mask id="Footer-by-night" class="Footer-mask"><rect class="Footer-night"',
    );
    expect(css).toContain("mask-type: alpha;");
    expect(css).toMatch(/\.Footer-day \{\s*fill: var\(--footer-day-line\);/);
    expect(css).toMatch(/\.Footer-night \{\s*fill: var\(--footer-night-ground\);/);
    expect(css).toContain("--footer-day-line: light-dark(var(--ink), transparent);");
    expect(css).toContain("--footer-night-ground: light-dark(transparent, var(--sun));");
  });

  test("the sea is seen from the shore: each swell nearer is lower on the page, wider and taller", () => {
    const s = SEA.swells;
    expect(html.match(/class="Footer-swell Footer-swell-\d"/g)).toHaveLength(s.length);
    for (let i = 1; i < s.length; i += 1) {
      const far = s[i - 1];
      const near = s[i];
      if (far === undefined || near === undefined) throw new Error("no swell");
      expect(near.top).toBeGreaterThan(far.top);
      expect(near.period).toBeGreaterThan(far.period);
      expect(near.rise).toBeGreaterThan(far.rise);
      expect(near.crest.length).toBeGreaterThan(far.crest.length);
    }
  });

  test("a swell drifts one tile, and every period divides the tile, so it loops without a seam", () => {
    expect(px(FOOTER_SCENE.seaDrift)).toBe(SEA.drift);
    expect(px(FOOTER_SCENE.sea)).toBe(SEA.height);
    for (const s of SEA.swells) expect(SEA.drift % s.period).toBe(0);
    expect(
      html.match(
        new RegExp(
          `<pattern id="[^"]+" patternUnits="userSpaceOnUse" patternTransform="[^"]+" width="${SEA.drift}"`,
          "g",
        ),
      ),
    ).toHaveLength(SEA.swells.length);
    // Each strip starts one tile before the sea and is wide enough for a phone.
    expect(html.match(new RegExp(`x="-${SEA.drift}" width="400%"`, "g"))).toHaveLength(
      SEA.swells.length,
    );
    expect(css.split("@keyframes Footer-drift {")[1]?.split("}")[0]).toContain(
      "transform: translateX(var(--footer-scene-sea-drift));",
    );
  });

  test("day and night are one drawing: the theme picks the cloud or the moon, the stars and the lights", () => {
    for (const c of [
      "Footer-cloud",
      "Footer-moon",
      "Footer-star",
      "Footer-glint",
      "Footer-beams",
    ]) {
      expect(html).toContain(`class="${c}`);
    }
    for (const pair of [
      "--footer-day-ground: light-dark(var(--paper), transparent);",
      "--footer-night-ground: light-dark(transparent, var(--sun));",
      "--footer-night-light: light-dark(transparent, var(--sun));",
      "--footer-beam: light-dark(transparent, var(--sun));",
    ]) {
      expect(css).toContain(pair);
    }
  });

  test("the words are in the page's own colours, with no scheme of their own", () => {
    expect(css).not.toContain("color-scheme");
    const link = css.split("  .Footer-link {")[1]?.split("\n  }\n")[0] ?? "";
    expect(link).toContain("color: inherit;");
  });
});

describe("Sister beats (issue 491)", () => {
  test("left out, nothing of it is drawn", () => {
    expect(body(<Footer {...state("default")} />)).not.toContain("Footer-beat");
  });

  test("a titled list before the form: each beat's name links to it, its line under it, then All beats", () => {
    const html = body(<Footer {...state("beats")} />);
    const list = html.indexOf('<section class="Footer-beats" aria-labelledby="footer-beats-');
    expect(list).toBeGreaterThan(-1);
    expect(list).toBeLessThan(html.indexOf('<div class="Footer-top">'));
    expect(html).toMatch(/<h2 class="Footer-beats-title" id="[^"]+-beats">Sister beats<\/h2>/);
    expect(html).toContain(
      '<li class="Footer-beat"><a class="Footer-beat-name" href="https://sea.example.org">The sea</a><p class="Footer-beat-line">Tides, ships and the ports between them.</p></li>',
    );
    expect(html.indexOf('href="https://breakerdelta.com">All beats</a>')).toBeGreaterThan(
      html.indexOf('href="https://climate.example.org"'),
    );
  });

  test("two footers on one page label their lists by ids of their own", () => {
    const html = body(
      <>
        <Footer {...state("beats")} />
        <Footer {...state("beatsZh")} />
      </>,
    );
    const ids = [...html.matchAll(/id="([^"]+-beats)"/g)].map((m) => m[1]);
    expect(ids.length).toBe(2);
    expect(new Set(ids).size).toBe(2);
  });
});
