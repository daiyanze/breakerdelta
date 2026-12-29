const OUTLET = /\s[-|–—]\s[^-|–—]{2,40}$/u;

export function titleKey(title: string): string {
  const text = title.normalize("NFKC").trim().toLowerCase();
  const letters = (s: string) => s.replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
  return letters(text.replace(OUTLET, "")) || letters(text) || text;
}

export function newHeadlines(titles: readonly string[], known: readonly string[]): number {
  const before = new Set(known.map(titleKey));
  return new Set(titles.map(titleKey).filter((key) => !before.has(key))).size;
}
