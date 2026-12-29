import { z } from "zod";

export const LanguageSchema = z.enum(["en", "zh", "zh-Hant", "ja"]);
export type Language = z.infer<typeof LanguageSchema>;

export const ModelLanguageSchema = LanguageSchema;
export type ModelLanguage = z.infer<typeof ModelLanguageSchema>;

export const LANGUAGE_TAGS = {
  en: "en",
  zh: "zh-Hans",
  "zh-Hant": "zh-Hant",
  ja: "ja",
} as const satisfies { readonly [L in Language]: string };

export const EDITION_DAYS_MAX = 30;

export const ChangeTypeSchema = z.enum([
  "wave_formed",
  "wave_rising",
  "summary_updated",
  "corrected",
  "withdrawn",
  "verdict",
  "went_flat",
]);
export type ChangeType = z.infer<typeof ChangeTypeSchema>;

export const EventStateSchema = z.enum(["echo", "resonance", "wave", "ebb", "closed"]);
export type EventState = z.infer<typeof EventStateSchema>;
