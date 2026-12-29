import { type SummarizeResult, SummarizeResultSchema } from "@bd/contracts";
import { echoes } from "@bd/db";
import type { Blobs } from "@bd/ports";
import { sql } from "drizzle-orm";
import { nameCitesNoAddress, writesNoMarkup } from "./assign.ts";
import type { Step, StepContext } from "./runner.ts";
import { type Draft, draftKey, outputOf, type SummarizeOutput } from "./summarize.ts";

export interface ValidateDeps {
  blobs: Blobs;
}

export type DraftCheck = "contract" | "echo_id" | "languages" | "address" | "markup";

export interface ValidateOutput {
  valid: string[];
  discarded: { topicId: string; check: DraftCheck }[];
}

export type DraftVerdict = { ok: true; value: SummarizeResult } | { ok: false; check: DraftCheck };

export function validateDraft(draft: Draft, reference: string): DraftVerdict {
  const parsed = SummarizeResultSchema.safeParse(draft.answer);
  if (!parsed.success) return { ok: false, check: "contract" };
  const value = parsed.data;
  const offered = new Set(draft.offered);
  if (!value.evidenceEchoIds.every((id) => offered.has(id))) return { ok: false, check: "echo_id" };
  const langs = value.texts.map((t) => t.lang);
  const asked = [...new Set(draft.languages)];
  if (
    langs.length !== asked.length ||
    new Set(langs).size !== langs.length ||
    !asked.every((l) => langs.includes(l as (typeof langs)[number]))
  ) {
    return { ok: false, check: "languages" };
  }
  const written = value.texts.flatMap((t) => [t.title, t.body]);
  if (!written.every((text) => nameCitesNoAddress(text, reference))) {
    return { ok: false, check: "address" };
  }
  if (!written.every(writesNoMarkup)) return { ok: false, check: "markup" };
  return { ok: true, value };
}

export async function readDraft(blobs: Blobs, slot: string, topicId: string): Promise<Draft> {
  const bytes = await blobs.get(draftKey(slot, topicId));
  if (bytes === null) throw new Error(`no draft for ${topicId} in ${slot}`);
  return JSON.parse(new TextDecoder().decode(bytes)) as Draft;
}

export async function referenceText(ctx: StepContext, draft: Draft): Promise<string> {
  const rows = await ctx.db
    .select({ title: echoes.title, excerpt: echoes.excerpt })
    .from(echoes)
    .where(sql`${echoes.id} IN (SELECT value FROM json_each(${JSON.stringify(draft.offered)}))`);
  return rows.flatMap((r) => [r.title, r.excerpt ?? ""]).join("\n");
}

export function validateStep(deps: ValidateDeps): Step {
  return {
    name: "validate",
    async run(ctx): Promise<ValidateOutput> {
      const output: ValidateOutput = { valid: [], discarded: [] };
      for (const { topicId } of outputOf<SummarizeOutput>(ctx, "summarize").drafted) {
        const draft = await readDraft(deps.blobs, ctx.slot, topicId);
        const verdict = validateDraft(draft, await referenceText(ctx, draft));
        if (verdict.ok) output.valid.push(topicId);
        else output.discarded.push({ topicId, check: verdict.check });
      }
      return output;
    },
  };
}
