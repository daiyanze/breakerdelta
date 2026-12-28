import { describe, expect, test } from "bun:test";
import { composeSheet, measure, type Sheet, type SheetStory } from "./sheet.ts";

/** Stories whose lengths differ, by a fixed rule: no randomness in a test. */
const stories = (count: number, top = 100): SheetStory[] =>
  Array.from({ length: count }, (_, i) => ({
    height: Math.max(top - i * 3, 1),
    title: 14 + ((i * 7) % 19),
    text: 60 + ((i * 53) % 210),
    picture: i % 3 === 0,
  }));

const placed = (sheet: Sheet) =>
  sheet.bands.flatMap((band) => band.flatMap((cell) => cell.stories.map((s) => s.index)));

describe("a text's length", () => {
  test("a CJK character is one, any other a half", () => {
    expect(measure("浪尖")).toBe(2);
    expect(measure("wave")).toBe(2);
    expect(measure("AI 芯片")).toBe(3.5);
    expect(measure("")).toBe(0);
  });
});

describe("setting a page", () => {
  test("no story, no band; one story, one cell", () => {
    expect(composeSheet([], { modules: 20, subscribe: false })).toEqual({
      banner: false,
      bands: [],
      briefs: [],
    });
    const one = composeSheet(stories(1), { modules: 20, subscribe: false });
    expect(one.bands).toEqual([[{ span: 4, stories: [{ index: 0, role: "lead" }] }]]);
  });

  test("every story is set once, in a module or among the briefs, whatever the count", () => {
    for (let count = 0; count <= 45; count++) {
      for (const subscribe of [true, false]) {
        const sheet = composeSheet(stories(count), { modules: 20, subscribe });
        const all = [...placed(sheet), ...sheet.briefs].sort((a, b) => a - b);
        expect({ count, all }).toEqual({ count, all: Array.from({ length: count }, (_, i) => i) });
        expect(sheet.briefs).toEqual(
          Array.from({ length: Math.max(count - 20, 0) }, (_, i) => i + 20),
        );
      }
    }
  });

  test("the first band is the lead on four columns and the second story on two", () => {
    const sheet = composeSheet(stories(12), { modules: 20, subscribe: true });
    const [lead, second] = sheet.bands[0] ?? [];
    expect(lead?.span).toBe(4);
    expect(lead?.stories[0]).toEqual({ index: 0, role: "lead" });
    expect(second?.span).toBe(2);
    expect(second?.stories[0]).toEqual({ index: 1, role: "main" });
  });

  test("every band fills at most six columns, and no module is narrower than two", () => {
    for (const count of [3, 8, 13, 20, 33]) {
      const sheet = composeSheet(stories(count), { modules: 24, subscribe: true });
      for (const band of sheet.bands) {
        expect(band.reduce((sum, cell) => sum + cell.span, 0)).toBeLessThanOrEqual(6);
        for (const cell of band) expect(cell.span).toBeGreaterThanOrEqual(2);
      }
    }
  });

  test("the subscribe module is one cell of two columns in the band under the lead, once; none when the page has no form", () => {
    for (const count of [1, 2, 5, 20]) {
      const sheet = composeSheet(stories(count), { modules: 20, subscribe: true });
      const cells = sheet.bands.flat().filter((cell) => cell.subscribe === true);
      expect(cells).toEqual([{ span: 2, stories: [], subscribe: true }]);
      expect(sheet.bands[1]?.some((cell) => cell.subscribe === true)).toBe(true);
    }
    const none = composeSheet(stories(9), { modules: 20, subscribe: false });
    expect(none.bands.flat().some((cell) => cell.subscribe === true)).toBe(false);
  });

  test("no two bands in a row have the same pattern", () => {
    const sheet = composeSheet(stories(40), { modules: 40, subscribe: true });
    const patterns = sheet.bands.map((band) => band.map((cell) => cell.span).join());
    expect(sheet.bands.length).toBeGreaterThan(4);
    // The last band may be whatever is left.
    for (let i = 1; i < patterns.length - 1; i++) expect(patterns[i]).not.toBe(patterns[i - 1]);
  });

  test("in a band, the longest text has the widest cell", () => {
    const list = stories(2);
    list.push({ height: 9, title: 12, text: 40, picture: false });
    list.push({ height: 8, title: 12, text: 400, picture: false });
    const sheet = composeSheet(list, { modules: 20, subscribe: false });
    const band = sheet.bands[1] ?? [];
    const widest = [...band].sort((a, b) => b.span - a.span)[0];
    if (band.some((cell) => cell.span !== band[0]?.span)) {
      expect(widest?.stories[0]?.index).toBe(3);
    }
  });

  test("a banner when the first wave is two and a half times the second", () => {
    const tall = stories(6);
    (tall[0] as SheetStory).height = 300;
    expect(composeSheet(tall, { modules: 20, subscribe: false }).banner).toBe(true);
    expect(composeSheet(stories(6), { modules: 20, subscribe: false }).banner).toBe(false);
    expect(composeSheet(stories(1), { modules: 20, subscribe: false }).banner).toBe(false);
  });

  test("the same stories give the same page", () => {
    const a = composeSheet(stories(27), { modules: 20, subscribe: true });
    const b = composeSheet(stories(27), { modules: 20, subscribe: true });
    expect(a).toEqual(b);
  });
});
