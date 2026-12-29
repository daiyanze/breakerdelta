/**
 * A lead time in words, for the story page's facts (owner, 2026-12-22).
 */
import type { Translate } from "../strings/index.ts";

/** A lead time in the page's words: minutes under an hour, hours under two days, else days. */
export function spanText(minutes: number, t: Translate): string {
  if (minutes < 60) return t("span.minutes", { count: Math.max(1, minutes) });
  const hours = Math.round(minutes / 60);
  if (hours < 48) return t("span.hours", { count: hours });
  return t("span.days", { count: Math.round(hours / 24) });
}
