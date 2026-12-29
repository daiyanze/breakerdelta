/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import { rawBody as body } from "../../testing/body.tsx";
import pageHeroStates from "./PageHero.states.tsx";
import { PageHero } from "./PageHero.tsx";

describe("the list pages' header (issue 133)", () => {
  test("the title as the page's heading, then the text", () => {
    expect(body(<PageHero title="What <changed>?" text="Newest first." />)).toBe(
      '<div class="PageHero"><div class="PageHero-head">' +
        '<h1 class="PageHero-title">What &lt;changed>?</h1>' +
        '<p class="PageHero-text">Newest first.</p></div></div>',
    );
  });

  test("level 2 for a second part of a page", () => {
    const html = body(<PageHero title="T" text="T" level={2} />);
    expect(html).toContain('<h2 class="PageHero-title">T</h2>');
    expect(html).not.toContain("<h1");
  });

  test("its states", () => {
    expect(Object.keys(pageHeroStates.states)).toEqual([
      "default",
      "long",
      "zh",
      "ja",
      "long-zh",
      "long-ja",
    ]);
  });
});
