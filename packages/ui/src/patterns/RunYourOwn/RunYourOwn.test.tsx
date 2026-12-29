/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import { rawBody as body } from "../../testing/body.tsx";
import runStates from "./RunYourOwn.states.tsx";
import { RunYourOwn, type RunYourOwnProps } from "./RunYourOwn.tsx";

const props = runStates.states.default as RunYourOwnProps;

describe("run your own (issue 132)", () => {
  test("a band with its anchor and link; each way a heading, a sentence, its command if any, and a link", () => {
    const html = body(<RunYourOwn {...props} />);
    expect(html).toStartWith(
      '<section class="Band" id="own" aria-labelledby="band-own" data-link>',
    );
    const ways = [
      ...html.matchAll(
        /<div class="RunYourOwn-way"><h3 class="RunYourOwn-title">([^<]+)<\/h3><p class="RunYourOwn-text">([^<]+)<\/p>(?:<p class="RunYourOwn-text"><code class="RunYourOwn-command">([^<]+)<\/code><\/p>)?<a class="RunYourOwn-link" href="([^"]+)">([^<]+)<\/a><\/div>/g,
      ),
    ].map(([, title, text, command, href, link]) => ({ title, text, command, href, link }));
    expect(ways).toEqual(
      props.ways.map((w) => ({
        title: w.title,
        text: w.text,
        command: w.command?.replaceAll("&", "&amp;"),
        href: w.link.href,
        link: w.link.text,
      })),
    );
    expect(html).toContain(`<a class="Band-link" href="${props.link.href}">${props.link.text}</a>`);
  });

  test("a way without a command shows no code", () => {
    const html = body(<RunYourOwn {...props} ways={props.ways.map(({ command: _, ...w }) => w)} />);
    expect(html).not.toContain("<code");
  });
});
