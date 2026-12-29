/**
 * Pure rules. No IO and no clock: time is always a parameter.
 * See AGENTS.md "Invariants" before changing anything here.
 *
 * The rules themselves live in `@breakerdelta/radar/topic` (ADR 0037): the
 * site and radar share one algorithm, changed in radar and taken here by a
 * version bump. Whether a topic is a wave is radar's event model
 * (`radar.ts`, ADR 0038); of the topic rules only those below are the
 * site's. The tests here pin their behaviour.
 */

export {
  attentionScore,
  change24h,
  countFirstHandSources,
  countIndependentSources,
  type EchoLike,
  EVENT_RISK_FLAGS,
  type EvidenceSource,
  isHighRisk,
  isUnverified,
  leadTimes,
  mainLabel,
  mergedTopicStatus,
  NAMED_RISK_FLAGS,
  needsAttention,
  needsSecondVote,
  normaliseUrl,
  type ParticipantRule,
  participantOf,
  passesAttention,
  roundScore,
  type SummaryCandidate,
  type SummaryReason,
  selectForSummary,
  slotId,
  slotStart,
  summaryDue,
  type TopicState,
  type TopicStatus,
  unsupportedFacts,
} from "@breakerdelta/radar/topic";
export { type BelongDecision, belongDecision, offIds } from "./belong.ts";
export { companiesIn, type NamedCompany } from "./company.ts";
export { unverifiedWording } from "./fact-gate.ts";
export * from "./radar.ts";
export { type HeatPoint, rankByRise, riseScores } from "./rank.ts";
export { newHeadlines, titleKey } from "./title.ts";
