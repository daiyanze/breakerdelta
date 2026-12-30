import type { Translate } from "../strings/index.ts";

export function spanText(minutes: number, t: Translate): string {
  if (minutes < 60) return t("span.minutes", { count: Math.max(1, minutes) });
  const hours = Math.round(minutes / 60);
  if (hours < 48) return t("span.hours", { count: hours });
  return t("span.days", { count: Math.round(hours / 24) });
}
