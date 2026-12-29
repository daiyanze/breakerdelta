/**
 * Pure rules. No IO and no clock: time is always a parameter.
 * See AGENTS.md "Invariants" before changing anything here.
 *
 * The rules themselves live in `@breakerdelta/radar/topic` (ADR 0037): the
 * site and radar share one algorithm, changed in radar and taken here by a
 * version bump. This package keeps the `@bd/core` name, so its importers do
 * not change, and its tests, which pin the rules' behaviour for the site.
 */

export * from "@breakerdelta/radar/topic";
export { type BelongDecision, belongDecision, offIds } from "./belong.ts";
export { companiesIn, type NamedCompany } from "./company.ts";
export { unverifiedWording } from "./fact-gate.ts";
export * from "./radar.ts";
export { type HeatPoint, rankByRise, riseScores } from "./rank.ts";
export { newHeadlines, titleKey } from "./title.ts";
