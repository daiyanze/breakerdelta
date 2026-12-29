export interface NamedCompany {
  id: string;
  aliases: readonly string[];
  exact: readonly string[];
}

const WORD = "[\\p{Script=Latin}\\p{N}]";
const LATIN = /\p{Script=Latin}/u;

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
  return LATIN.test(alias) || /^[\d\s#-]+$/u.test(alias) ? `(?<!${WORD})${body}(?!${WORD})` : body;
}

function matcher(aliases: readonly string[], flags: string): RegExp | null {
  const parts = aliases.filter((a) => a.trim().length > 0).map(pattern);
  return parts.length === 0 ? null : new RegExp(parts.join("|"), flags);
}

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
