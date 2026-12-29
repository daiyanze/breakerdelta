import { describe, expect, test } from "bun:test";
import { LanguageSchema, RiskFlagSchema, SettingsSchema, UNVERIFIED_WORDING } from "@bd/contracts";
import { EVENT_RISK_FLAGS, NAMED_RISK_FLAGS, unverifiedWording } from "./index.ts";

const MIN = SettingsSchema.parse({}).factGateFirstHandSources;
describe("fact gate (ADR 0006, #47)", () => {
  test("the default threshold is two first-hand sources", () => {
    expect(MIN).toBe(2);
  });

  test("every flag in the contract is either a name or an event", () => {
    const known = new Set([...NAMED_RISK_FLAGS, ...EVENT_RISK_FLAGS]);
    expect([...known].sort()).toEqual([...RiskFlagSchema.options].sort());
  });

  test("the neutral wording exists in every language, with the threshold filled in", () => {
    for (const lang of LanguageSchema.options) {
      expect(UNVERIFIED_WORDING[lang].label.length).toBeGreaterThan(0);
      expect(UNVERIFIED_WORDING[lang].note).toContain("{min}");
      const w = unverifiedWording(lang, 3);
      expect(w.label).toBe(UNVERIFIED_WORDING[lang].label);
      expect(w.note).toContain("3");
      expect(w.note).not.toContain("{min}");
    }
    expect(unverifiedWording("en", 2).note).toBe(
      "We could not confirm this with 2 first-hand sources. The wording below says only what was reported and by whom.",
    );
  });
});
