/** @jsxImportSource preact */
import { describe, expect, test } from "bun:test";
import { renderDocument } from "../../runtime/index.ts";
import blockStates from "./FrontBlocks.states.tsx";
import { FrontBlocks, type FrontBlocksProps } from "./FrontBlocks.tsx";

const html = (p: FrontBlocksProps) =>
  renderDocument(<FrontBlocks {...p} />).replace("<!doctype html>", "");

function state(name: string): FrontBlocksProps {
  const props = blockStates.states[name];
  if (props === undefined) throw new Error(`no state ${name}`);
  return props;
}

const names = (out: string) =>
  [...out.matchAll(/<section[^>]* aria-label="([^"]+)"/g)].map((m) => m[1]);

describe("the blocks under the front page's news (owner, 2026-12-22)", () => {
  test("in one order, each a named section; one left out leaves nothing behind", () => {
    expect(names(html(state("default")))).toEqual([
      "Before the mainstream press",
      "A founder stays out, and agents meet their first limits",
      "Tallest this week",
      "Top of each section",
      "New launches",
    ]);
    const past = html(state("past"));
    expect(names(past)).toEqual(["Before the mainstream press", "New launches"]);
    expect(past).not.toContain("FrontBlocks-pair");
    expect(html(state("weekOnly"))).toStartWith(
      '<div class="FrontBlocks"><div class="FrontBlocks-pair"><section',
    );
  });

  test("the guide: its links are a named navigation; with no paragraph, the heading and the links", () => {
    const out = html(state("default"));
    expect(out).toContain(
      '<nav class="FrontBlocks-reports" aria-label="Daily, weekly, monthly">' +
        '<a class="FrontBlocks-report" href="/reports/daily">Daily</a>',
    );
    const none = html(state("noGuide"));
    expect(none).toContain('class="FrontBlocks-reports"');
    expect(none).not.toContain('class="FrontBlocks-guide"');
  });

  test("a section's item and the launches keep the ids the section bar leads to", () => {
    const out = html(state("default"));
    expect(out).toContain('<li class="FrontBlocks-section" id="section-models">');
    expect(out).toContain('aria-label="New launches" id="band-launches"');
  });

  test("text is text: markup in a launch's title is escaped", () => {
    const out = html({
      launches: {
        id: "l",
        title: "New",
        items: [{ href: "/x", title: { text: "<b>x</b>", lang: "en" }, meta: "" }],
      },
    });
    expect(out).not.toContain("<b>");
  });
});
