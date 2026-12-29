import { type Language, UNVERIFIED_WORDING } from "@bd/contracts";

export function unverifiedWording(
  lang: Language,
  minFirstHandSources: number,
): { label: string; note: string } {
  const w = UNVERIFIED_WORDING[lang];
  return { label: w.label, note: w.note.replaceAll("{min}", String(minFirstHandSources)) };
}
