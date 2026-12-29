/**
 * The prompts that ship, one per task, each with a version (ADR 0005: a
 * summary records its prompt version). A prompt turns a driver input into
 * the messages of one tool-less call; fetched text goes in only as data
 * (invariant 6).
 *
 * The assign prompt is `assign-prompt.ts` (#43, M2-02); the summarize
 * prompt is `summarize-prompt.ts` (#44, M2-03); the attend prompt is
 * `attend-prompt.ts` (#675); the guide prompt is `guide-prompt.ts`
 * (ADR 0039). Each has its own file and
 * one entry here, plus eval cases in `evals/cases/<task>/`. The eval
 * (`bun scripts/eval.ts`, `evals/README.md`) runs every prompt listed here,
 * and a PR that changes one gets the result posted by
 * `.github/workflows/evals.yml`. Change a prompt's text and you change its
 * version.
 */
import { ASSIGN_PROMPT } from "./assign-prompt.ts";
import { ATTEND_PROMPT } from "./attend-prompt.ts";
import { BELONG_PROMPT } from "./belong-prompt.ts";
import { CATEGORIZE_PROMPT } from "./categorize-prompt.ts";
import type {
  AssignInput,
  AttendInput,
  BelongInput,
  CategorizeInput,
  GuideInput,
  LaunchNoteInput,
  SummarizeInput,
} from "./driver.ts";
import { GUIDE_PROMPT } from "./guide-prompt.ts";
import type { ChatMessage } from "./index.ts";
import { LAUNCH_PROMPT } from "./launch-prompt.ts";
import { SUMMARIZE_PROMPT } from "./summarize-prompt.ts";

export interface Prompt<I> {
  /** Names this text of the prompt, e.g. `assign-v1`. A new text gets a new version. */
  version: string;
  messages(input: I): ChatMessage[];
}

export interface Prompts {
  assign?: Prompt<AssignInput>;
  summarize?: Prompt<SummarizeInput>;
  /** The attention scorer (#675). */
  attend?: Prompt<AttendInput>;
  /** Which echoes are not part of a topic's story (ADR 0047). */
  belong?: Prompt<BelongInput>;
  /** The writer of a report's guide (ADR 0039). */
  guide?: Prompt<GuideInput>;
  /** A category for topics with none (owner, 2026-12-21). */
  categorize?: Prompt<CategorizeInput>;
  /** The new launches' lines (owner, 2026-12-21). */
  launch?: Prompt<LaunchNoteInput>;
}

/** The prompts that ship. */
export const PROMPTS: Prompts = {
  assign: ASSIGN_PROMPT,
  summarize: SUMMARIZE_PROMPT,
  attend: ATTEND_PROMPT,
  belong: BELONG_PROMPT,
  guide: GUIDE_PROMPT,
  categorize: CATEGORIZE_PROMPT,
  launch: LAUNCH_PROMPT,
};
