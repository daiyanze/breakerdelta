/** The guide's checks (ADR 0039): what code refuses before a guide is published. */
import { describe, expect, test } from "bun:test";
import type { Report } from "@bd/contracts";
import { fakeGuide } from "@bd/judge";
import { guideInput, offeredWaves, validateGuide } from "../src/core/guide.ts";

const REFS = ["w1", "w2", "w3"];
const LANGS = ["en", "zh"];
const REFERENCE = [
  "Chipmaker board rules out its founder",
  "The board of Nordlake said the founder will not return. 1,200 staff were told on Monday.",
  "芯片厂商 Nordlake 的董事会表示创始人不会回归。",
  "A browser asks before agents act",
  "Six banks went offline within the same hour.",
].join("\n");

const guide = (text: string, refs = ["w1"], more: Record<string, unknown> = {}) => ({
  texts: LANGS.map((lang) => ({
    lang,
    title: "What the week was about",
    paragraphs: [{ text, refs }],
    ...more,
  })),
});

const check = (answer: unknown, langs = LANGS) => {
  const verdict = validateGuide(answer, REFS, langs, REFERENCE);
  return verdict.ok ? "ok" : verdict.check;
};

describe("validateGuide", () => {
  test("a guide that cites offered waves and says what the summaries say passes", () => {
    expect(check(guide("The board of Nordlake said the founder will not return."))).toBe("ok");
    expect(check(guide("Six banks went offline, and 1,200 staff were told.", ["w1", "w3"]))).toBe(
      "ok",
    );
  });

  test("contract: an unknown key at any level, no paragraph, or a paragraph with no ref", () => {
    expect(check({ ...guide("Fine."), rank: 1 })).toBe("contract");
    expect(check(guide("Fine.", ["w1"], { height: 196 }))).toBe("contract");
    expect(check(guide("Fine.", []))).toBe("contract");
    expect(check({ texts: LANGS.map((lang) => ({ lang, title: "T", paragraphs: [] })) })).toBe(
      "contract",
    );
    expect(check("not an object")).toBe("contract");
  });

  test("languages: exactly one text per language asked for", () => {
    expect(check(guide("Fine."), ["en"])).toBe("languages");
    expect(check(guide("Fine."), ["en", "zh", "ja"])).toBe("languages");
    const twice = guide("Fine.");
    expect(check({ texts: [twice.texts[0], twice.texts[0]] })).toBe("languages");
    // A language repeated in settings is asked for once.
    expect(check(guide("Fine."), ["en", "zh", "en"])).toBe("ok");
  });

  test("ref: a ref that was not offered, or a ref written inside a text", () => {
    expect(check(guide("Fine.", ["w4"]))).toBe("ref");
    expect(check(guide("Fine.", ["chipmaker-board"]))).toBe("contract");
    expect(check(guide("The board decided (w1)."))).toBe("ref");
    expect(check(guide("See w2 for the browser."))).toBe("ref");
  });

  test("address and markup: no URL, dotted name, tag, Markdown link or email", () => {
    expect(check(guide("Read more at https://nordlake.example/board."))).toBe("address");
    expect(check(guide("As nordlake.com reported, the founder stays out."))).toBe("address");
    expect(check(guide("The founder <b>will not</b> return."))).toBe("markup");
    expect(check(guide("The founder [will not](x) return."))).toBe("markup");
  });

  test("facts: a name or a figure none of the offered titles and summaries holds", () => {
    expect(check(guide("The board of Zorblatt said the founder will not return."))).toBe("facts");
    expect(check(guide("The board said 4,800 staff were told."))).toBe("facts");
    expect(check(guide("Nordlake 的董事会表示创始人不会回归。"))).toBe("ok");
  });

  test("the fake's guide passes for any offered waves", () => {
    const waves = REFS.map((ref) => ({
      ref,
      slug: ref,
      title: "T",
      summary: "S",
      category: null,
      formed: false,
      reference: "T\nS",
    }));
    const input = guideInput("daily", false, waves, ["en", "zh", "zh-Hant", "ja"]);
    expect(validateGuide(fakeGuide(input), REFS, input.languages, "T\nS")).toMatchObject({
      ok: true,
    });
  });
});

describe("offeredWaves", () => {
  const wave = (slug: string, summaries: { lang: "en" | "zh" | "ja"; text: string }[]) =>
    ({
      slug,
      headlines: [
        { lang: "en", text: `${slug} headline` },
        { lang: "zh", text: `${slug} 标题` },
      ],
      shortTitles: [],
      sourceHeadline: { lang: "en", text: `${slug} as its source wrote it` },
      peak: 100,
      peakAt: "2026-11-19T14:00:00+09:00",
      formed: slug === "b",
      category: slug === "a" ? "models" : null,
      sourceCount: 3,
      echoCount: 5,
      summaries,
      image: null,
    }) satisfies Report["waves"][number];
  const report = {
    waves: [
      wave("a", [{ lang: "en", text: "a in English" }]),
      wave("none", []),
      wave("b", [{ lang: "zh", text: "b 的摘要" }]),
    ],
  } as unknown as Report;

  test("the waves with a summary, in the report's order, each under its ref; English first, else the site's order", () => {
    const offered = offeredWaves(report, ["zh", "en"]);
    expect(offered.map((w) => [w.ref, w.slug, w.title, w.summary])).toEqual([
      ["w1", "a", "a headline", "a in English"],
      ["w2", "b", "b 标题", "b 的摘要"],
    ]);
    expect(offered[0]?.reference).toContain("a as its source wrote it");
    const input = guideInput("weekly", true, offered, ["en"]);
    expect(input.waves).toEqual([
      {
        ref: "w1",
        title: "a headline",
        summary: "a in English",
        category: "models",
        formed: false,
      },
      { ref: "w2", title: "b 标题", summary: "b 的摘要", formed: true },
    ]);
  });
});
