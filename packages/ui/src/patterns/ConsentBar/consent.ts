export const CONSENT_KEY = "bd-cookie-choice";

export const ANSWER_DAYS = 183;

const DAY_MS = 24 * 60 * 60 * 1000;

export type Answer = "allow" | "no";

export const CHOICE_HREF = "#cookie-choice";

export function readAnswer(storage: () => Pick<Storage, "getItem">, now: number): Answer | null {
  let raw: string | null = null;
  try {
    raw = storage().getItem(CONSENT_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;
  try {
    const kept = JSON.parse(raw) as { answer?: unknown; at?: unknown };
    if (kept.answer !== "allow" && kept.answer !== "no") return null;
    if (typeof kept.at !== "number" || !Number.isFinite(kept.at)) return null;
    const age = now - kept.at;
    if (age < 0 || age >= ANSWER_DAYS * DAY_MS) return null;
    return kept.answer;
  } catch {
    return null;
  }
}

export function writeAnswer(
  storage: () => Pick<Storage, "setItem">,
  answer: Answer,
  now: number,
): void {
  try {
    storage().setItem(CONSENT_KEY, JSON.stringify({ answer, at: now }));
  } catch {}
}

export function asksNotToTrack(nav: {
  doNotTrack?: string | null;
  globalPrivacyControl?: boolean;
}): boolean {
  return nav.doNotTrack === "1" || nav.doNotTrack === "yes" || nav.globalPrivacyControl === true;
}

export function gaScriptUrl(id: string): string {
  return `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
}
