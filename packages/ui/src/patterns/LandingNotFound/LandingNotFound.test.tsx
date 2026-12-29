/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument } from "../../runtime/index.ts";
import { LandingNotFound } from "./LandingNotFound.tsx";

function body(node: JSX.Element): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      {node}
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

const props = {
  title: "The tide took this <page>.",
  text: "There is no page at this address.",
  home: { href: "/?a=1&b=2", text: "Go to the front page" },
  beat: { href: "https://ai-tech.example.org/", text: "Open the AI and tech beat" },
  art: "404: Delta asleep as the zero, Breaker calling from a four",
};

describe("the landing page's not-found content", () => {
  test("the number, then the heading (the page's h1), the text and the two ways out", () => {
    const html = body(<LandingNotFound {...props} />);
    const at = (text: string) => html.indexOf(text);
    expect(html).toContain('<h1 class="LandingNotFound-title">The tide took this &lt;page>.</h1>');
    expect(html).toContain('<p class="LandingNotFound-text">There is no page at this address.</p>');
    expect(at("LandingNotFound-number")).toBeLessThan(at("LandingNotFound-title"));
    expect(at("LandingNotFound-title")).toBeLessThan(at("LandingNotFound-text"));
    expect(at("LandingNotFound-text")).toBeLessThan(at("LandingNotFound-ways"));
  });

  test("two buttons: the front page is the main action, then the beat", () => {
    const html = body(<LandingNotFound {...props} />);
    expect(html).toContain(
      '<a class="Button" href="/?a=1&amp;b=2" data-variant="solid">Go to the front page</a>',
    );
    expect(html).toContain(
      '<a class="Button" href="https://ai-tech.example.org/">Open the AI and tech beat</a>',
    );
    expect(html.match(/<a /g)?.length).toBe(2);
  });

  test("the number is one named picture: two fours, the cat as the zero, the gull on the last four", () => {
    const html = body(<LandingNotFound {...props} />);
    expect(html).toContain(
      'role="img" aria-label="404: Delta asleep as the zero, Breaker calling from a four"',
    );
    expect(html.match(/class="LandingNotFound-digit"/g)?.length).toBe(2);
    expect(html.match(/data-mascot="delta" data-pose="curled-up"/g)?.length).toBe(1);
    expect(html.match(/data-mascot="breaker" data-pose="calling"/g)?.length).toBe(1);
    // The mascots are part of the picture, not pictures of their own.
    expect(html.match(/role="img"/g)?.length).toBe(1);
    const zero = html.indexOf("LandingNotFound-zero");
    const gull = html.indexOf("LandingNotFound-gull");
    expect(zero).toBeGreaterThan(html.indexOf("LandingNotFound-digit"));
    expect(gull).toBeGreaterThan(html.lastIndexOf('class="LandingNotFound-digit"'));
  });
});
