import { z } from "zod";
import { SettingsSchema } from "./model.ts";
import {
  EchoItemSchema,
  IdSchema,
  InstantSchema,
  LocalizedTextSchema,
  OriginalTextSchema,
  SlotSchema,
  SlugSchema,
} from "./read.ts";

const TopicNameFields = {
  slug: SlugSchema,
  headlines: z.array(LocalizedTextSchema),
  sourceHeadline: OriginalTextSchema,
};

export const DeskSettingsSchema = z.object({
  current: SettingsSchema,
  updatedAt: InstantSchema.nullable(),
  history: z.array(
    z.object({
      changedAt: InstantSchema,
      changes: z.array(
        z.object({
          key: z.string().min(1),
          from: z.unknown(),
          to: z.unknown(),
        }),
      ),
    }),
  ),
});
export type DeskSettings = z.infer<typeof DeskSettingsSchema>;

export const CorrectionTopicsSchema = z.object({
  items: z.array(
    z.object({
      topicId: IdSchema,
      ...TopicNameFields,
      summaryStatus: z.enum(["published", "withdrawn", "none"]),
      summaryVersion: z.number().int().positive().nullable(),
      publishedAt: InstantSchema.nullable(),
      corrections: z.number().int().nonnegative(),
      recentEchoes: z.array(EchoItemSchema),
    }),
  ),
});
export type CorrectionTopics = z.infer<typeof CorrectionTopicsSchema>;

export const DeskCorrectionsSchema = z.object({
  items: z.array(
    z.object({
      id: IdSchema,
      kind: z.enum(["correction", "withdrawal", "merge"]),
      at: InstantSchema,
      ...TopicNameFields,
      version: z.number().int().positive().nullable(),
      texts: z.array(LocalizedTextSchema).min(1),
    }),
  ),
});
export type DeskCorrections = z.infer<typeof DeskCorrectionsSchema>;

export const ScanLogSchema = z.object({
  runs: z.array(
    z.object({
      slot: SlotSchema,
      startedAt: InstantSchema,
      finishedAt: InstantSchema.nullable(),
      status: z.enum(["running", "done", "failed"]),
      groupsOk: z.number().int().nonnegative(),
      groupsFailed: z.array(IdSchema),
      newEchoes: z.number().int().nonnegative(),
      wavesFormed: z.number().int().nonnegative(),
      summariesWritten: z.number().int().nonnegative(),
      error: z.string().max(200).nullable(),
    }),
  ),
});
export type ScanLog = z.infer<typeof ScanLogSchema>;

export const MailKindSchema = z.enum([
  "morning",
  "weekly",
  "notice",
  "correction",
  "announcement",
  "letter",
]);

export const MailNextSchema = z.object({
  kind: z.enum(["morning", "weekly"]),
  at: InstantSchema,
  recipients: z.number().int().nonnegative(),
  waves: z.number().int().nonnegative(),
  held: z.boolean(),
});

export const DeskMailSchema = z.object({
  transport: z.object({
    name: z.string().min(1).nullable(),
    configured: z.boolean(),
  }),
  next: MailNextSchema.nullable(),
  recentSends: z.array(
    z.object({
      id: IdSchema,
      kind: MailKindSchema,
      subject: z.string().min(1).nullable(),
      at: InstantSchema,
      recipients: z.number().int().nonnegative(),
      delivered: z.number().int().nonnegative(),
      bounced: z.number().int().nonnegative(),
      unsubscribed: z.number().int().nonnegative(),
    }),
  ),
  subscribers: z.object({
    confirmed: z.number().int().nonnegative(),
    pending: z.number().int().nonnegative(),
    unsubscribed30d: z.number().int().nonnegative(),
    stopped: z.number().int().nonnegative(),
  }),
});
export type DeskMail = z.infer<typeof DeskMailSchema>;

export interface DeskQueries {
  settings(): Promise<DeskSettings>;
  correctionTopics(): Promise<CorrectionTopics>;
  corrections(): Promise<DeskCorrections>;
  scanLog(): Promise<ScanLog>;
  mail(): Promise<DeskMail>;
}
