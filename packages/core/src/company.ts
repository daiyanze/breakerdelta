/**
 * Which companies a title names (owner, 2026-12-29): the data page counts
 * a company by the echoes whose title holds one of its aliases. Only the
 * title is read, by code. A name outside the list is not counted.
 */

/** A company as the `companies` setting lists it; only what matching reads. */
export interface NamedCompany {
  id: string;
  aliases: readonly string[];
  exact: readonly string[];
}

/** Letters a word in Latin script is made of, and digits: what may not touch an alias in Latin letters. */
const WORD = "[\\p{Script=Latin}\\p{N}]";
const LATIN = /\p{Script=Latin}/u;

/** An alias as a pattern: spaces as any spacing, `#` as a number and what is written onto it. */
function pattern(alias: string): string {
  const body = alias
    .normalize("NFKC")
    .trim()
    .split(/\s+/u)
    .map((part) =>
      part
        .split("#")
        .map((text) => text.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"))
        .join(`\\d${WORD}*(?:\\.\\d${WORD}*)*`),
    )
    .join("\\s+");
  // Chinese and Japanese are written without spaces, so only an alias in Latin letters or digits is a whole word.
  return LATIN.test(alias) || /^[\d\s#-]+$/u.test(alias) ? `(?<!${WORD})${body}(?!${WORD})` : body;
}

function matcher(aliases: readonly string[], flags: string): RegExp | null {
  const parts = aliases.filter((a) => a.trim().length > 0).map(pattern);
  return parts.length === 0 ? null : new RegExp(parts.join("|"), flags);
}

/**
 * A function that gives the ids of the companies a title names, in the
 * list's order. An alias matches in any case, an `exact` one only as it is
 * written. Full-width letters are read as their plain forms.
 */
export function companiesIn(companies: readonly NamedCompany[]): (title: string) => string[] {
  const tests = companies.map((c) => ({
    id: c.id,
    any: matcher(c.aliases, "iu"),
    exact: matcher(c.exact, "u"),
  }));
  return (title) => {
    const text = title.normalize("NFKC");
    return tests
      .filter((t) => (t.any?.test(text) ?? false) || (t.exact?.test(text) ?? false))
      .map((t) => t.id);
  };
}
