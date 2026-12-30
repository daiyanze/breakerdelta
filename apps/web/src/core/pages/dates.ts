import type { Language } from "@bd/contracts";

export function stampDate(at: string, lang: Language, timeZone: string): string {
  return new Intl.DateTimeFormat(lang, { month: "short", day: "numeric", timeZone }).format(
    Date.parse(at),
  );
}
