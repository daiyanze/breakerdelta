/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import { rawBody as body } from "../../testing/body.tsx";
import { BeatMenu, Masthead, type MastheadBeats } from "./Masthead.tsx";

const EN = { home: "/", name: "Breaker Delta" };

const BEATS: MastheadBeats = {
  heading: "Beats",
  label: "Beat: AI and tech",
  links: [
    {
      href: "https://ai-tech.example.org",
      name: "AI and tech",
      line: "You are here",
      current: true,
    },
    { href: "https://sea.example.org", name: "The sea", line: "Tides and ships." },
  ],
  all: { href: "https://breakerdelta.com", label: "All beats at breakerdelta.com" },
  open: true,
};

describe("masthead", () => {
  test("one link home holds the mark and the wordmark; the mark is decorative", () => {
    const html = body(<Masthead {...EN} />);
    expect(html).toStartWith(
      '<div class="Masthead"><a class="Masthead-home" href="/"><svg class="Masthead-mark" viewBox="0 0 512 512" aria-hidden="true">',
    );
    expect(html).toEndWith('</svg><span class="Masthead-name">Breaker Delta</span></a></div>');
  });

  test("the local name sits beside the wordmark in the same link, the Japanese with its reading (issue 147)", () => {
    expect(body(<Masthead {...EN} localName={{ text: "浪尖" }} />)).toContain(
      '<span class="Masthead-name">Breaker Delta</span><span class="Masthead-local">浪尖</span></a>',
    );
    expect(
      body(<Masthead {...EN} localName={{ text: "波頭", reading: "なみがしら" }} />),
    ).toContain('<span class="Masthead-local"><ruby>波頭<rt>なみがしら</rt></ruby></span></a>');
  });

  test("the tools come after the link", () => {
    expect(body(<Masthead {...EN} tools={<span>T</span>} />)).toEndWith(
      '</a><div class="Masthead-tools"><span>T</span></div></div>',
    );
  });
});

describe("the beat menu (issue 491)", () => {
  test("a drop-down: the button names this site's beat, which is marked", () => {
    const html = body(<BeatMenu {...BEATS} />);
    expect(html).toStartWith('<details class="Masthead-beats" data-menu open>');
    expect(html).toContain(
      '<summary class="Masthead-beat-button" aria-label="Beat: AI and tech">AI and tech<svg',
    );
    expect(html).toContain(
      '<a class="Masthead-beat" href="https://ai-tech.example.org" aria-current="true"><span class="Masthead-beat-name">AI and tech</span><span class="Masthead-beat-line">You are here</span></a>',
    );
    expect(html).toContain(
      '<a class="Masthead-beat" href="https://sea.example.org"><span class="Masthead-beat-name">The sea</span>',
    );
    expect(html).toContain(
      '<a class="Masthead-beat-all" href="https://breakerdelta.com">All beats at breakerdelta.com</a>',
    );
  });

  test("with no beat marked, the button says the heading", () => {
    const links = BEATS.links.map(({ current: _, ...link }) => link);
    const html = body(<BeatMenu {...BEATS} label="Beats" links={links} />);
    expect(html).toContain('aria-label="Beats">Beats<svg');
    expect(html).not.toContain("aria-current");
  });
});
