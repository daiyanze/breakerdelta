import { SettingsSchema, type SiteMeta } from "@bd/contracts";
import type { Translate } from "../strings/index.ts";

export const WAVE_THRESHOLD = SettingsSchema.shape.waveThreshold.parse(undefined);

export function every(minutes: number, t: Translate): string {
  return minutes === 60 ? t("about.every.hour") : t("about.every.minutes", { minutes });
}

export function whatItIs(
  meta: Pick<SiteMeta, "siteName" | "runIntervalMinutes">,
  t: Translate,
): string {
  return t("about.text", {
    name: meta.siteName,
    every: every(meta.runIntervalMinutes, t),
    count: WAVE_THRESHOLD,
  });
}
