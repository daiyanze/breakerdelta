/**
 * The model driver: what the pipeline's model steps (assign, summarize) call.
 * Two implementations take the same input: the provider chain over HTTP, and
 * the fake in `fake.ts` for tests and previews. A step is given a driver and
 * never knows which one it has.
 *
 * Inputs carry echo IDs and the text a prompt needs, nothing else. Outputs are
 * the model contracts from `@bd/contracts`: echoes and topics by ID only
 * (invariant 2), and no wave, height or rank (invariant 1).
 */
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

/** One echo as a model sees it. */
export interface DriverEcho {
  id: string;
  title: string;
  /** The echo's excerpt, as its source gave it. */
  summary?: string;
  /**
   * The text of the echo's page, when the enrich step read it (#45).
   * Summarize only; fetched content, so a prompt puts it in as data.
   */
  page?: string;
}

/** One shortlisted topic the assign step offers. */
export interface DriverTopic {
  id: string;
  name: string;
  aliases?: readonly string[];
  /** Titles of its earliest echoes. Fetched content: a prompt puts them in as data. */
  titles?: readonly string[];
}

export interface AssignInput {
  /** The new echoes; each gets one assignment. */
  echoes: readonly DriverEcho[];
  /** The shortlist. An assignment to any other topic ID is invalid. */
  topics: readonly DriverTopic[];
  /**
   * The category keys a new topic may take (`topicCategories`, #655).
   * Absent or empty: the prompt asks for none.
   */
  categories?: readonly string[];
}

/**
 * attend (#675): the echoes of one topic, by id, title and excerpt. No
 * source name, group or count: the scorer must not reward who reported it.
 */
export interface AttendInput {
  echoes: readonly DriverEcho[];
}

/**
 * belong (ADR 0047): the topic's name, titles of echoes already found to
 * belong, and the echoes to judge, by id, title and excerpt. No source,
 * group, URL or count.
 */
export interface BelongInput {
  name: string;
  known: readonly string[];
  echoes: readonly DriverEcho[];
}

export interface SummarizeInput {
  /** The topic's name, as assign proposed it. */
  name: string;
  /** The echoes the summary may cite. At least one. */
  echoes: readonly DriverEcho[];
  /** One text per language, in this order (ADR 0032: `zh-Hant` in Taiwan's wording). */
  languages: readonly ModelLanguage[];
}

/** One wave of a period as the guide's writer sees it (ADR 0039). */
export interface GuideWave {
  /** The ref the answer cites it by: `w1`, `w2`, ... in the report's order. */
  ref: string;
  /** Its title and its published summary, in one language of the site. */
  title: string;
  summary: string;
  /** The category's key, when it has one. */
  category?: string;
  /** True when it formed in the period. */
  formed: boolean;
}

/**
 * guide (ADR 0039): a period's waves, tallest first, by ref, title and
 * published summary. No height, rank, count, source or address.
 */
export interface GuideInput {
  kind: "daily" | "weekly" | "monthly";
  /** True when the period is over: the guide looks back on all of it. */
  final: boolean;
  waves: readonly GuideWave[];
  /** One text per language, in this order. */
  languages: readonly ModelLanguage[];
}

/** One topic as the categorize call sees it (owner, 2026-12-21). */
export interface CategorizeTopic {
  /** The ref the answer cites it by: `t1`, `t2`, ... */
  ref: string;
  /** Its title, and its published summary when it has one, in one language of the site. */
  title: string;
  summary?: string;
}

/**
 * categorize (owner, 2026-12-21): topics with no category, and the keys
 * of `topicCategories` to choose from. No height, rank, count, source or
 * address.
 */
export interface CategorizeInput {
  topics: readonly CategorizeTopic[];
  categories: readonly string[];
}

/** One new launch as the launch-notes call sees it (owner, 2026-12-21). */
export interface LaunchNoteLaunch {
  /** The ref the answer cites it by: `l1`, `l2`, ... */
  ref: string;
  /** Its source's own title. */
  title: string;
  /** Where it launched, by the fetch group's name: "Product Hunt". */
  site: string;
  /** Its source's own excerpt, cut short, when it has one. */
  excerpt?: string;
}

/**
 * launch (owner, 2026-12-21): new launches (新品), and the languages to
 * write their lines in. No height, rank, count, id or address.
 */
export interface LaunchNoteInput {
  launches: readonly LaunchNoteLaunch[];
  languages: readonly ModelLanguage[];
}

/**
 * The result says which provider and model answered, so a summary can record
 * its writer (ADR 0005).
 */
export interface ModelDriver {
  assign(input: AssignInput): Promise<ChainResult<AssignResult>>;
  summarize(input: SummarizeInput): Promise<ChainResult<SummarizeResult>>;
  /**
   * The attention scorer (#675). Optional: a driver without it has no
   * attend model, and the pipeline skips the attend step.
   */
  attend?(input: AttendInput): Promise<ChainResult<AttentionResult>>;
  /**
   * Which echoes are not part of a topic's story (ADR 0047). Optional: a
   * driver without it has no belong model, and the pipeline skips the
   * belong step.
   */
  belong?(input: BelongInput): Promise<ChainResult<BelongResult>>;
  /**
   * The writer of a report's guide (ADR 0039). Optional: a driver without
   * it has no guide model, and the pipeline skips the guide step.
   */
  guide?(input: GuideInput): Promise<ChainResult<GuideResult>>;
  /**
   * The categorizer of topics with no category (owner, 2026-12-21).
   * Optional: a driver without it has no categorize model, and the
   * pipeline skips the categorize step.
   */
  categorize?(input: CategorizeInput): Promise<ChainResult<CategorizeResult>>;
  /**
   * The writer of the new launches' lines (owner, 2026-12-21). Optional: a
   * driver without it has no launch model, and the pipeline skips the
   * launch-notes step.
   */
  launch?(input: LaunchNoteInput): Promise<ChainResult<LaunchNoteResult>>;
}
