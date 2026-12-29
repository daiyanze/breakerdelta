/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument } from "../../runtime/index.ts";
import { Notice } from "./Notice.tsx";

/** What the notice renders to, through the one renderer the site uses. */
function html(node: JSX.Element): string {
  const page = renderDocument(
    <Document lang="en" title="T">
      {node}
    </Document>,
  );
  return page.slice(page.indexOf("<body>") + 6, page.indexOf("</body>"));
}

describe("the correction notice (README: 更正, issue 127)", () => {
  test("a title with the time, what changed in its own language, and that the original is kept", () => {
    const out = html(
      <Notice
        title="Correction, Nov 18 at 09:30"
        text={{ text: "第 2 版 <b>", lang: "zh" }}
        kept="The original text is kept."
      />,
    );
    expect(out).toBe(
      '<article class="Notice"><h3 class="Notice-title">Correction, Nov 18 at 09:30</h3><p class="Notice-change"><span lang="zh">第 2 版 &lt;b></span> The original text is kept.</p></article>',
    );
  });

  test("a full-width stop brings its own space", () => {
    const out = html(<Notice title="T" text={{ text: "错了。", lang: "zh" }} kept="K" />);
    expect(out).toContain("错了。</span>K</p>");
  });
});
