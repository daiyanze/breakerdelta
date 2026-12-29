/** The attention gate (#675): weighting, the second vote, rounds and the gate. */
import { describe, expect, test } from "bun:test";
import { type AttentionResult, SettingsSchema } from "@bd/contracts";
import { attentionScore, needsAttention, needsSecondVote, roundScore } from "./index.ts";

const WEIGHTS = SettingsSchema.parse({}).attentionWeights;
const axes = (s: number, n: number, c: number, r: number, a: number) => ({
  significance: s,
  novelty: n,
  credibility: c,
  resonance: r,
  actionability: a,
});

describe("attentionScore", () => {
  test("weighs the axes by the type's row (AIHOT's table)", () => {
    const r: AttentionResult = { type: "model_release", axes: axes(8, 6, 7, 5, 3) };
    // 3*8 + 2*6 + 2*7 + 2*5 + 1*3
    expect(attentionScore(r, WEIGHTS)).toBe(63);
    const paper: AttentionResult = { type: "research_paper", axes: axes(8, 6, 7, 10, 3) };
    // resonance has weight 0 for a paper: 5*8 + 3*6 + 1*7 + 0 + 1*3
    expect(attentionScore(paper, WEIGHTS)).toBe(68);
  });

  test("is 0 to 100 for every type and every value", () => {
    for (const type of Object.keys(WEIGHTS) as AttentionResult["type"][]) {
      expect(attentionScore({ type, axes: axes(0, 0, 0, 0, 0) }, WEIGHTS)).toBe(0);
      expect(attentionScore({ type, axes: axes(10, 10, 10, 10, 10) }, WEIGHTS)).toBe(100);
    }
  });

  test("the weights come from the settings", () => {
    const flat = { ...WEIGHTS, tool_or_prompt: axes(2, 2, 2, 2, 2) };
    const r: AttentionResult = { type: "tool_or_prompt", axes: axes(10, 0, 0, 0, 0) };
    expect(attentionScore(r, WEIGHTS)).toBe(10);
    expect(attentionScore(r, flat)).toBe(20);
  });
});

describe("second vote and rounds", () => {
  test("a second vote only within the band around the threshold", () => {
    expect(needsSecondVote(55, 55, 12)).toBe(true);
    expect(needsSecondVote(43, 55, 12)).toBe(true);
    expect(needsSecondVote(67, 55, 12)).toBe(true);
    expect(needsSecondVote(42, 55, 12)).toBe(false);
    expect(needsSecondVote(68, 55, 12)).toBe(false);
    expect(needsSecondVote(56, 55, 0)).toBe(false);
  });

  test("a round's score is the floor of the mean of its votes", () => {
    expect(roundScore([60])).toBe(60);
    expect(roundScore([60, 51])).toBe(55);
    expect(roundScore([54, 55])).toBe(54);
    expect(roundScore([])).toBeNull();
  });

  test("a topic is scored at the threshold, then again when its participants double", () => {
    expect(needsAttention(2, null, 3)).toBe(false);
    expect(needsAttention(3, null, 3)).toBe(true);
    expect(needsAttention(5, 3, 3)).toBe(false);
    expect(needsAttention(6, 3, 3)).toBe(true);
  });
});
