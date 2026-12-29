import type {
  AssignResult,
  AttentionResult,
  BelongResult,
  CategorizeResult,
  GuideResult,
  Language,
  LaunchNoteResult,
  ModelLanguage,
  SummarizeResult,
} from "@bd/contracts";
import type { ChainResult } from "./index.ts";

export interface DriverEcho {
  id: string;
  title: string;
  summary?: string;
  page?: string;
}

export interface DriverTopic {
  id: string;
  name: string;
  aliases?: readonly string[];
  titles?: readonly string[];
}

export interface AssignInput {
  echoes: readonly DriverEcho[];
  topics: readonly DriverTopic[];
  categories?: readonly string[];
}

export interface AttendInput {
  echoes: readonly DriverEcho[];
}

export interface BelongInput {
  name: string;
  known: readonly string[];
  echoes: readonly DriverEcho[];
}

export interface SummarizeInput {
  name: string;
  echoes: readonly DriverEcho[];
  languages: readonly ModelLanguage[];
}

export interface GuideWave {
  ref: string;
  title: string;
  summary: string;
  category?: string;
  formed: boolean;
}

export interface GuideInput {
  kind: "daily" | "weekly" | "monthly";
  final: boolean;
  waves: readonly GuideWave[];
  languages: readonly ModelLanguage[];
}

export interface CategorizeTopic {
  ref: string;
  title: string;
  summary?: string;
}

export interface CategorizeInput {
  topics: readonly CategorizeTopic[];
  categories: readonly string[];
}

export interface LaunchNoteLaunch {
  ref: string;
  title: string;
  site: string;
  excerpt?: string;
}

export interface LaunchNoteInput {
  launches: readonly LaunchNoteLaunch[];
  languages: readonly ModelLanguage[];
}

export interface ModelDriver {
  assign(input: AssignInput): Promise<ChainResult<AssignResult>>;
  summarize(input: SummarizeInput): Promise<ChainResult<SummarizeResult>>;
  attend?(input: AttendInput): Promise<ChainResult<AttentionResult>>;
  belong?(input: BelongInput): Promise<ChainResult<BelongResult>>;
  guide?(input: GuideInput): Promise<ChainResult<GuideResult>>;
  categorize?(input: CategorizeInput): Promise<ChainResult<CategorizeResult>>;
  launch?(input: LaunchNoteInput): Promise<ChainResult<LaunchNoteResult>>;
}
