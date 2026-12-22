import { describe, expect, test } from "bun:test";
import { firstSentence } from "./sentence.ts";

describe("the first sentence of a summary", () => {
  test("by the language's own full stop", () => {
    expect(firstSentence("The banks went offline at noon. All six share a vendor.", "en")).toBe(
      "The banks went offline at noon.",
    );
    expect(firstSentence("六家银行的网上银行中断。它们用同一家供应商。", "zh")).toBe(
      "六家银行的网上银行中断。",
    );
    expect(firstSentence("六行のオンライン取引が停止した。原因は同じ。", "ja")).toBe(
      "六行のオンライン取引が停止した。",
    );
  });

  test("an abbreviation is not a sentence, a decimal point ends none, and one sentence is kept whole", () => {
    expect(firstSentence("U.S. Senators asked for a hearing on it. It is in May.", "en")).toBe(
      "U.S. Senators asked for a hearing on it.",
    );
    expect(firstSentence("Version 2.5 scored 81.3 on the test. Others did not.", "en")).toBe(
      "Version 2.5 scored 81.3 on the test.",
    );
    expect(firstSentence("No full stop here", "en")).toBe("No full stop here");
    expect(firstSentence("", "en")).toBe("");
  });
});
