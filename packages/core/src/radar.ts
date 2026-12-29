import type { GroupLabels, Settings } from "@bd/contracts";
import { type Params, ParamsOverride, resolveParams } from "@breakerdelta/radar/contracts";
import { type Obs, type ParticipantRule, participantOf } from "@breakerdelta/radar/core";

export type { Params } from "@breakerdelta/radar/contracts";
export {
  DAY,
  type DeliverableEvent,
  type Delivered,
  digest,
  type EventEval,
  type EventInput,
  evaluate,
  HOUR,
  nextRevision,
  type Obs,
  rankWaves,
  sourceHeatReferences,
} from "@breakerdelta/radar/core";

export interface RadarEcho {
  id: string;
  groupId: string;
  url: string;
  title: string;
  excerpt: string | null;
  publishedAt: number | null;
  firstSeenAt: number;
  heat: number;
  scope: "pass" | "block" | "unknown" | null;
}

export interface RadarGroup {
  labels: GroupLabels;
  participant: ParticipantRule;
}

export function toObs(echo: RadarEcho, group: RadarGroup, role?: GroupLabels["role"]): Obs | null {
  if (echo.scope === "block") return null;
  return {
    item: echo.id,
    url: echo.url,
    title: echo.title,
    text: echo.excerpt ?? "",
    source: echo.groupId,
    tier: group.labels.tier,
    kind: group.labels.kind,
    role: role ?? group.labels.role,
    participant: participantOf(
      { groupId: echo.groupId, url: echo.url, title: echo.title },
      group.participant,
    ),
    outlinks: [],
    hits: Math.max(0, echo.heat),
    publishedAt: echo.publishedAt ?? echo.firstSeenAt,
    firstSeenAt: echo.firstSeenAt,
  };
}

export type RadarSettings = Pick<
  Settings,
  | "waveThreshold"
  | "attentionThreshold"
  | "attentionWeights"
  | "halfLifeHours"
  | "heatNormalisation"
  | "heatReferencePercentile"
  | "roleWeights"
  | "momentumHours"
  | "risingNewParticipants"
  | "staleHours"
  | "radarParams"
>;

export function toParams(settings: RadarSettings): Params {
  const overrides = ParamsOverride.parse(settings.radarParams);
  return resolveParams({
    waveParticipants: settings.waveThreshold,
    attentionThreshold: settings.attentionThreshold,
    attentionWeights: settings.attentionWeights,
    heatHalfLifeHours: settings.halfLifeHours,
    heatNormalisation: settings.heatNormalisation === "group" ? "source" : "none",
    heatReferencePercentile: settings.heatReferencePercentile,
    roleWeights: settings.roleWeights,
    momentumHours: settings.momentumHours,
    risingNewParticipants: settings.risingNewParticipants,
    staleHours: settings.staleHours,
    ...overrides,
  });
}

export function v2State(
  state: "echo" | "resonance" | "wave" | "ebb" | "closed",
  waveAt: number | null,
): "echo" | "up" | "flat" {
  if (state === "wave") return "up";
  return waveAt !== null && (state === "ebb" || state === "closed") ? "flat" : "echo";
}
