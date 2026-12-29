/**
 * Titles that say the same thing. An aggregator and a republisher give a
 * story's own headline again, often with the outlet added at its end
 * (`Headline - Outlet`), so two echoes can differ by URL and add nothing.
 */

/** `Headline - Outlet`: a spaced dash or bar, then a short last part. */
const OUTLET = /\s[-|–—]\s[^-|–—]{2,40}$/u;

/**
 * What is left of a title once case, width, spacing, punctuation and an
 * outlet at its end are dropped. Two titles with the same key are the same
 * headline. A title with no letter or digit is its own key.
 */
export function titleKey(title: string): string {
  const text = title.normalize("NFKC").trim().toLowerCase();
  const letters = (s: string) => s.replace(/[^\p{L}\p{M}\p{N}]+/gu, "");
  return letters(text.replace(OUTLET, "")) || letters(text) || text;
}

/** How many different headlines `titles` has that `known` has not. */
export function newHeadlines(titles: readonly string[], known: readonly string[]): number {
  const before = new Set(known.map(titleKey));
  return new Set(titles.map(titleKey).filter((key) => !before.has(key))).size;
}
