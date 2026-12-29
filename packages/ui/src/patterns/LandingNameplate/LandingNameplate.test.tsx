/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument } from "../../runtime/index.ts";
import { LandingNameplate } from "./LandingNameplate.tsx";

function body(node: JSX.Element): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      {node}
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

const dateline = {
  edition: "News, measured as <waves>",
  month: "Dec",
  day: "28",
  date: "Monday, December 28, 2026",
  dateTime: "2026-12-28",
  note: "Hourly, free, open source",
};

describe("the landing page's nameplate", () => {
  test("the name is one link named by `name`; its letters and mascots are hidden from readers", () => {
    const html = body(<LandingNameplate home="/ja/" name="Breaker Delta" />);
    expect(html).toContain(
      '<a class="LandingNameplate-home" href="/ja/" aria-label="Breaker Delta">',
    );
    expect(html).toContain('<span class="LandingNameplate-name" aria-hidden="true">');
    expect(html.match(/<a /g)?.length).toBe(1);
    // The letters spell the name.
    const name = html.slice(html.indexOf("LandingNameplate-name"));
    expect(name.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<[^>]*>/g, "")).toContain(
      "Breaker Delta",
    );
  });

  test("Breaker stands on the first e, Delta sleeps on the D", () => {
    const html = body(<LandingNameplate home="/" name="Breaker Delta" />);
    const gull = html.indexOf('data-mascot="breaker" data-pose="standing"');
    const cat = html.indexOf('data-mascot="delta" data-pose="napping"');
    expect(html.slice(0, gull)).toMatch(
      /Br<span class="LandingNameplate-letter">e<span class="LandingNameplate-gull"><svg[^>]*$/,
    );
    expect(html.slice(0, cat)).toMatch(
      /aker <span class="LandingNameplate-letter">D<span class="LandingNameplate-cat"><svg[^>]*$/,
    );
    expect(html.match(/class="Mascot"/g)?.length).toBe(2);
  });

  test("without mascots and dateline (the 404 page), the name alone", () => {
    const html = body(<LandingNameplate home="/" name="Breaker Delta" mascots={false} />);
    expect(html).not.toContain('class="Mascot"');
    expect(html).not.toContain("LandingNameplate-dateline");
    expect(html).not.toContain("LandingNameplate-tools");
  });

  test("the dateline: the edition's line, the calendar with the date, the note", () => {
    const html = body(<LandingNameplate home="/" name="Breaker Delta" dateline={dateline} />);
    expect(html).toContain(
      '<span class="LandingNameplate-edition">News, measured as &lt;waves></span>',
    );
    expect(html).toContain(
      '<span class="LandingNameplate-calendar" aria-hidden="true"><span class="LandingNameplate-month">Dec</span><span class="LandingNameplate-day">28</span></span><time datetime="2026-12-28">Monday, December 28, 2026</time>',
    );
    expect(html).toContain('<span class="LandingNameplate-note">Hourly, free, open source</span>');
  });

  test("on an edition's page the steps to the editions beside it follow the note; one with no address is not a link", () => {
    const html = body(
      <LandingNameplate
        home="/"
        name="Breaker Delta"
        dateline={{
          ...dateline,
          pager: { previous: { label: "Previous", href: "/edition/a" }, next: { label: "Next" } },
        }}
      />,
    );
    expect(html).toContain(
      '<span class="LandingNameplate-pager"><span class="LandingNameplate-note">Hourly, free, open source</span><a class="LandingNameplate-step" href="/edition/a">Previous</a><span class="LandingNameplate-step" aria-disabled="true">Next</span></span></p>',
    );
  });

  test("the tools come before the name", () => {
    const html = body(
      <LandingNameplate home="/" name="Breaker Delta">
        <button type="button">tool</button>
      </LandingNameplate>,
    );
    expect(html.indexOf("LandingNameplate-tools")).toBeLessThan(
      html.indexOf("LandingNameplate-home"),
    );
  });

  test("the day's editions: a menu after the date that needs no script, the page's own marked; the line is then a division", () => {
    const html = body(
      <LandingNameplate
        home="/"
        name="Breaker Delta"
        dateline={{
          ...dateline,
          picker: {
            label: "Editions",
            items: [
              { label: "13:00", href: "/edition/a" },
              { label: "14:00", href: "/", current: true },
            ],
          },
        }}
      />,
    );
    expect(html).toContain('<div class="LandingNameplate-dateline">');
    expect(html).not.toContain('<p class="LandingNameplate-dateline">');
    expect(html).toContain(
      '</time><details class="LandingNameplate-picker"><summary class="LandingNameplate-pick">Editions</summary>' +
        '<ul class="LandingNameplate-editions"><li><a class="LandingNameplate-pick-link" href="/edition/a">13:00</a></li>' +
        '<li><a class="LandingNameplate-pick-link" href="/" aria-current="true">14:00</a></li></ul></details></span>',
    );
  });

  test("the site's: the name as the heading, the sections after the dateline, one marked", () => {
    const html = body(
      <LandingNameplate
        home="/"
        name="Breaker Delta"
        heading
        dateline={dateline}
        nav={{
          label: "Main",
          links: [
            { href: "/", label: "Front page", current: true },
            { href: "/about", label: "About <us>" },
          ],
        }}
      />,
    );
    expect(html).toContain('<h1 class="LandingNameplate-title"><a class="LandingNameplate-home"');
    expect(html).toContain(
      '<nav class="LandingNameplate-nav" aria-label="Main"><a class="LandingNameplate-link" href="/" aria-current="page">Front page</a><a class="LandingNameplate-link" href="/about">About &lt;us></a></nav>',
    );
    expect(html.indexOf("LandingNameplate-dateline")).toBeLessThan(
      html.indexOf("LandingNameplate-nav"),
    );
  });

  test("with no dateline the sections' row says so, and carries the double rule", () => {
    const html = body(
      <LandingNameplate
        home="/"
        name="Breaker Delta"
        nav={{ label: "Main", links: [{ href: "/", label: "Front page" }] }}
      />,
    );
    expect(html).toContain('<nav class="LandingNameplate-nav" aria-label="Main" data-first>');
    expect(html).not.toContain("<h1");
  });

  test("another name is set plain: no mascots, the name as text", () => {
    const html = body(<LandingNameplate home="/" name="The <Harbour> Gazette" />);
    expect(html).not.toContain('class="Mascot"');
    expect(html).toContain(
      '<span class="LandingNameplate-name LandingNameplate-own" aria-hidden="true">The &lt;Harbour> Gazette</span>',
    );
    expect(html).toContain('aria-label="The &lt;Harbour> Gazette"');
  });
});
