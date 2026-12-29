/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument } from "../../runtime/index.ts";
import { Colophon } from "./Colophon.tsx";

function body(node: JSX.Element): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      {node}
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

const index = {
  title: "In this issue",
  pages: [
    { href: "/", label: "Front <page>", page: "Page 1" },
    { href: "/data", label: "Data", page: "Page 2" },
  ],
};

describe("the colophon (owner's prototype, 2026-12-28)", () => {
  test("the paper, the index with each page's number, the edition", () => {
    const html = body(
      <Colophon
        brand={{ name: "Breaker Delta", line: "News." }}
        index={index}
        edition={{ title: "Thursday", lines: ["16:00 edition", "53 waves"] }}
      />,
    );
    expect(html).toContain('<b class="Colophon-name">Breaker Delta</b>News.');
    expect(html).toContain('<nav class="Colophon-part" aria-label="In this issue">');
    expect(
      [...html.matchAll(/<a class="Colophon-link" href="([^"]*)">/g)].map((m) => m[1]),
    ).toEqual(["/", "/data"]);
    expect(html).toContain("Front &lt;page>");
    expect(html).toContain("<span>Page 2</span>");
    expect(html).toContain('<span class="Colophon-line">53 waves</span>');
  });

  test("no edition, no third part", () => {
    const html = body(<Colophon brand={{ name: "Breaker Delta", line: "News." }} index={index} />);
    expect(html).not.toContain("Colophon-edition");
  });
});
