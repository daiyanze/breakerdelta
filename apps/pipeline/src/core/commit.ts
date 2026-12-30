import { type EvidenceSource, isUnverified, slotStart, unsupportedFacts } from "@bd/core";
import { echoes, events, summaries, summaryTexts } from "@bd/db";
import type { Blobs } from "@bd/ports";
import { and, eq, max, sql } from "drizzle-orm";
import type { LaunchGroup } from "../sources/launch-groups.ts";
import { readEnriched } from "./enrich.ts";
import type { Step } from "./runner.ts";
import { readSettings } from "./settings.ts";
import { outputOf } from "./summarize.ts";
import { withTraditional } from "./traditional.ts";
import { readDraft, referenceText, type ValidateOutput, validateDraft } from "./validate.ts";

export interface CommitDeps {
  blobs: Blobs;
  groups: readonly LaunchGroup[];
}

export interface CommitOutput {
  published: string[];
  formed: string[];
  discarded: string[];
}

const CHUNK = 500;

function chunks<T>(rows: readonly T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < rows.length; i += CHUNK) out.push(rows.slice(i, i + CHUNK));
  return out;
}

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function summaryId(slot: string, topicId: string): Promise<string> {
  return `s${(await sha256(`${slot}:${topicId}`)).slice(0, 24)}`;
}

export function commitStep(deps: CommitDeps): Step {
  return {
    name: "commit",
    async run(ctx): Promise<CommitOutput> {
      const nowMs = ctx.now();
      const at = slotStart(ctx.slot);
      const { settings } = await readSettings(ctx.db, nowMs);
      const firstHandGroups = new Set(
        deps.groups.filter((g) => g.tier === "first_hand").map((g) => g.id),
      );
      const evidenceOf = async (ids: readonly string[]): Promise<EvidenceSource[]> => {
        const out: EvidenceSource[] = [];
        for (const part of chunks([...new Set(ids)])) {
          const rows = await ctx.db
            .select({ groupId: echoes.groupId })
            .from(echoes)
            .where(sql`${echoes.id} IN (SELECT value FROM json_each(${JSON.stringify(part)}))`);
          for (const r of rows)
            out.push({ groupId: r.groupId, firstHand: firstHandGroups.has(r.groupId) });
        }
        return out;
      };
      const sourcesOf = async (topicId: string, ids: readonly string[]): Promise<string> => {
        const cited = [...new Set(ids)];
        const parts: string[] = [];
        for (const part of chunks(cited)) {
          const rows = await ctx.db
            .select({ title: echoes.title, excerpt: echoes.excerpt })
            .from(echoes)
            .where(sql`${echoes.id} IN (SELECT value FROM json_each(${JSON.stringify(part)}))`);
          for (const r of rows) parts.push(r.title, r.excerpt ?? "");
        }
        const pages = await readEnriched(deps.blobs, ctx.slot, topicId);
        for (const id of cited) parts.push(pages.get(id) ?? "");
        return parts.join("\n");
      };
      const { valid, discarded } = outputOf<ValidateOutput>(ctx, "validate");
      const output: CommitOutput = { published: [], formed: [], discarded: [] };

      const already = async (id: string) =>
        (await ctx.db
          .select({ id: summaries.id })
          .from(summaries)
          .where(eq(summaries.id, id))
          .get()) !== undefined;

      const discard = async (topicId: string) => {
        const id = await summaryId(ctx.slot, topicId);
        if (!(await already(id))) {
          const draft = await readDraft(deps.blobs, ctx.slot, topicId);
          await ctx.db.insert(summaries).values({
            id,
            topicId,
            version: null,
            status: "discarded",
            reason: draft.reason,
            writer: draft.provider,
            model: draft.model,
            promptVersion: draft.promptVersion ?? null,
            sourceTextRead: draft.sourceTextRead === true,
            slot: ctx.slot,
            createdAt: nowMs,
          });
        }
        output.discarded.push(topicId);
      };

      for (const topicId of valid) {
        const id = await summaryId(ctx.slot, topicId);
        if (await already(id)) {
          const row = await ctx.db
            .select({ status: summaries.status, version: summaries.version })
            .from(summaries)
            .where(eq(summaries.id, id))
            .get();
          if (row?.status === "discarded") output.discarded.push(topicId);
          else {
            output.published.push(topicId);
            if (row?.version === 1) output.formed.push(topicId);
          }
          continue;
        }
        const latest = await ctx.db
          .select({ version: max(summaries.version) })
          .from(summaries)
          .where(and(eq(summaries.topicId, topicId), eq(summaries.status, "published")))
          .get();
        const first = (latest?.version ?? null) === null;
        const draft = await readDraft(deps.blobs, ctx.slot, topicId);
        const verdict = validateDraft(draft, await referenceText(ctx, draft));
        if (!verdict.ok) {
          await discard(topicId);
          continue;
        }
        const value = verdict.value;
        const version = (latest?.version ?? 0) + 1;
        const unverified = isUnverified(
          value.riskFlags,
          await evidenceOf(value.evidenceEchoIds),
          settings.factGateFirstHandSources,
        );
        const factsNotFound =
          unsupportedFacts(
            value.texts.flatMap((t) => [t.title, t.body]),
            await sourcesOf(topicId, value.evidenceEchoIds),
          ).length > 0;

        const writes: Parameters<typeof ctx.db.batch>[0][number][] = [
          ctx.db.insert(summaries).values({
            id,
            topicId,
            version,
            status: "published",
            reason: draft.reason,
            writer: draft.provider,
            model: draft.model,
            promptVersion: draft.promptVersion ?? null,
            riskFlags: JSON.stringify(value.riskFlags),
            unverified,
            factsNotFound,
            sourceTextRead: draft.sourceTextRead === true,
            slot: ctx.slot,
            createdAt: nowMs,
          }),
          ctx.db.insert(summaryTexts).values(
            withTraditional(value.texts).map((t) => ({
              summaryId: id,
              lang: t.lang,
              title: t.title,
              body: t.body,
            })),
          ),
          ...chunks([...new Set(value.evidenceEchoIds)]).map((part) =>
            ctx.db.run(sql`INSERT INTO summary_evidence (summary_id, echo_id)
              SELECT ${id}, value FROM json_each(${JSON.stringify(part)})`),
          ),
        ];
        if (first) {
          writes.push(
            ctx.db.insert(events).values({
              type: "wave_formed",
              topicId,
              slot: ctx.slot,
              at,
              summaryId: id,
            }),
          );
        } else {
          writes.push(
            ctx.db.insert(events).values({
              type: "summary_updated",
              topicId,
              slot: ctx.slot,
              at,
              summaryId: id,
            }),
          );
        }
        const [head, ...rest] = writes;
        if (head) await ctx.db.batch([head, ...rest]);
        output.published.push(topicId);
        if (first) output.formed.push(topicId);
      }

      for (const { topicId } of discarded) await discard(topicId);
      return output;
    },
  };
}
