/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import { rawBody as body } from "../../testing/body.tsx";
import dataStates from "./DataLinks.states.tsx";
import { DataLinks, type DataLinksProps } from "./DataLinks.tsx";

const props = dataStates.states.default as DataLinksProps;

describe("take the data (issue 132)", () => {
  test("a band with its anchor; each item a title and a line, a link when it has an href", () => {
    const html = body(<DataLinks {...props} />);
    expect(html).toStartWith('<section class="Band" id="open" aria-labelledby="band-open">');
    const items = [
      ...html.matchAll(
        /<li class="DataLinks-cell"><(a|div) class="DataLinks-item"(?: href="([^"]+)")?><span class="DataLinks-title">([^<]+)<\/span><span class="DataLinks-text">([^<]+)<\/span><\/(?:a|div)><\/li>/g,
      ),
    ].map(([, tag, href, title, text]) => ({ tag, title, text, href }));
    expect(items).toEqual(
      props.items.map((i) => ({
        tag: i.href === undefined ? "div" : "a",
        title: i.title,
        text: i.text,
        href: i.href,
      })),
    );
  });

  test("words are text", () => {
    const html = body(<DataLinks {...props} items={[{ title: "<b>", text: "a & b" }]} />);
    expect(html).toContain(
      '<span class="DataLinks-title">&lt;b></span><span class="DataLinks-text">a &amp; b</span>',
    );
  });
});
