import { z } from "zod";
import { SettingsSchema } from "./model.ts";
import { InstantSchema } from "./read.ts";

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

export const MailKindSchema = z.enum([
  "morning",
  "weekly",
  "notice",
  "correction",
  "announcement",
  "letter",
]);
