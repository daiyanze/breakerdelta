/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import { rawBody as body } from "../../testing/body.tsx";
import comicStates from "./AboutComic.states.tsx";
import { AboutComic, type AboutComicProps } from "./AboutComic.tsx";

const props = comicStates.states.default as AboutComicProps;

describe("the about page's comic (issue 132)", () => {
  test("an ordered list of two panels: echo and wave, each a drawing, a heading and a sentence", () => {
    const html = body(<AboutComic {...props} />);
    expect(html).toStartWith('<ol class="AboutComic">');
    const panels = [
      ...html.matchAll(
        /<li class="AboutComic-panel"><svg class="AboutComic-art" viewBox="0 0 300 200" role="img" aria-label="([^"]+)">[\s\S]*?<\/svg><h2 class="AboutComic-title">([^<]+)<\/h2><p class="AboutComic-text">([^<]+)<\/p><\/li>/g,
      ),
    ].map(([, art, title, text]) => ({ art, title, text }));
    expect(panels).toEqual(
      [props.echo, props.wave].map(({ art, title, text }) => ({ art, title, text })),
    );
  });

  test("the words are the page's, escaped", () => {
    const html = body(
      <AboutComic {...props} echo={{ ...props.echo, title: "<b>", art: 'a "ripple"' }} />,
    );
    expect(html).toContain('<h2 class="AboutComic-title">&lt;b></h2>');
    expect(html).toContain('aria-label="a &quot;ripple&quot;"');
    expect(html).not.toContain("<text");
  });

  test("every shape is coloured by a class, none by an attribute (so it follows the theme)", () => {
    const html = body(<AboutComic {...props} />);
    expect(html).not.toMatch(/\s(fill|stroke)="/);
    for (const shape of html.matchAll(/<(path|circle|rect|text)\s([^>]*)>/g)) {
      expect({ shape: shape[0], classed: /class="AboutComic-/.test(shape[2] ?? "") }).toEqual({
        shape: shape[0],
        classed: true,
      });
    }
  });
});
