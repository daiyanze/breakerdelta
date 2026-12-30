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
  version: string;
  messages(input: I): ChatMessage[];
}

export interface Prompts {
  assign?: Prompt<AssignInput>;
  summarize?: Prompt<SummarizeInput>;
  attend?: Prompt<AttendInput>;
  belong?: Prompt<BelongInput>;
  guide?: Prompt<GuideInput>;
  categorize?: Prompt<CategorizeInput>;
  launch?: Prompt<LaunchNoteInput>;
}

export const PROMPTS: Prompts = {
  assign: ASSIGN_PROMPT,
  summarize: SUMMARIZE_PROMPT,
  attend: ATTEND_PROMPT,
  belong: BELONG_PROMPT,
  guide: GUIDE_PROMPT,
  categorize: CATEGORIZE_PROMPT,
  launch: LAUNCH_PROMPT,
};
