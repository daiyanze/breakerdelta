import { describe, expect, test } from "bun:test";
import { BEATS } from "./beats.ts";
import { createLanding } from "./landing.ts";
import { REPOSITORY, RUN_COMMAND } from "./links.ts";
import { STRINGS } from "./strings/index.ts";

const beat = BEATS[0];
if (beat === undefined) throw new Error("no beat");
const landing = createLanding({ beats: BEATS, boards: async () => null });
const page = async (path: string) =>
  (await landing.fetch(new Request(`https://example.org${path}`))).text();

describe("the newspaper page's parts (owner, 2026-12-28)", () => {
  test("the old sections' anchors still land on a part of the page", async () => {
    const html = await page("/");
    for (const anchor of ["beats", "how", "run"]) expect(html).toContain(` id="${anchor}"`);
  });

  test("no rule, strip or wave between the parts: all of them in the page's one column (owner, 2026-12-19)", async () => {
    const html = await page("/");
    // The track record's band was taken off in 2026-12.
    expect(html).not.toContain('id="record"');
    expect(html).toContain('<main class="page" id="main" tabindex="-1"><div class="LandingFront">');
    expect(html).not.toContain("Band-sea");
    expect(html).not.toContain("data-rule");
  });

  test("the parts come in the page's order: the article, the coupon, the notices, the index", async () => {
    const html = await page("/");
    const at = ["how", "subscribe", "run", "beats"].map((a) => html.indexOf(` id="${a}"`));
    expect(at.every((i) => i > -1)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });

  for (const [path, lang, prefix] of [
    ["/", "en", ""],
    ["/zh-hans/", "zh", "/zh-hans"],
    ["/ja/", "ja", "/ja"],
  ] as const) {
    test(`${path}: no track record link; the repository, the command, the read API and the MCP address`, async () => {
      const html = await page(path);
      expect(html).not.toContain(`href="${beat.origin}${prefix}/record"`);
      expect(html).toContain(`href="${REPOSITORY}"`);
      expect(html).toContain(`<code>${RUN_COMMAND.replaceAll("&", "&amp;")}</code>`);
      expect(html).toContain(`<code>curl ${beat.origin}/api/v1/board</code>`);
      expect(html).toContain(`<code>${beat.origin}/mcp</code>`);
      expect(html).toContain(`href="${beat.origin}${prefix}/reports"`);
      expect(html).toContain(`href="${beat.origin}${prefix}/about#height"`);
      const t = STRINGS[lang];
      for (const key of [
        "landing.front.article.title",
        "landing.front.own.title",
        "landing.front.index",
      ] as const) {
        expect(html).toContain(t[key]);
      }
    });
  }
});
