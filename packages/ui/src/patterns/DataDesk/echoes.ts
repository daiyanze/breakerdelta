/**
 * The data page's arithmetic over echoes (owner's prototype, 2026-12-27):
 * which source groups reported most, which reported early, how long a
 * story stays warm and how it spread from group to group. Pure: echoes in,
 * numbers out. An echo here is a wave, a source group and when the site
 * first saw it, which is when it was scanned, not when it was published.
 */

/** The echoes as the page sends them: names once, then a row of indexes per echo. */
export interface DeskEchoes {
  slugs: readonly string[];
  groups: readonly { id: string; name: string }[];
  /** The calendar days in the site's time zone, as "2026-11-19". */
  days: readonly string[];
  /** The companies the echoes' titles name, each with its name in the page's language. */
  companies?: readonly { id: string; name: string }[];
  /** A wave's index, a group's index, minutes since 1970, a day's index, then the indexes of the companies it names, if any. */
  rows: readonly (readonly [number, number, number, number, (readonly number[])?])[];
}

export interface DeskEcho {
  slug: string;
  group: string;
  /** Minutes since 1970. */
  at: number;
  day: string;
  /** The ids of the companies its title names. */
  companies: readonly string[];
}

/** How many stories a group reports before its lag is told, and the span and step of a story's first days. */
export const DESK_ECHOES = {
  stories: 4,
  hours: 72,
  step: 6,
  spreads: 4,
  groups: 8,
  companies: 8,
  /** The days of "lately", and of the span before it that it is set against. */
  shift: 7,
} as const;

export function decode(packed: DeskEchoes): DeskEcho[] {
  const echoes: DeskEcho[] = [];
  for (const [slug, group, at, day, named] of packed.rows) {
    const s = packed.slugs[slug];
    const g = packed.groups[group]?.id;
    const d = packed.days[day];
    if (s !== undefined && g !== undefined && d !== undefined) {
      const companies = (named ?? []).flatMap((i) => packed.companies?.[i]?.id ?? []);
      echoes.push({ slug: s, group: g, at, day: d, companies });
    }
  }
  return echoes;
}

export interface EchoFilter {
  /** Only echoes of these waves. */
  slugs?: ReadonlySet<string>;
  from?: string;
  to?: string;
  /** Only echoes of these groups; none chosen is every group. */
  groups?: readonly string[];
  /** Only echoes that name one of these companies; none chosen is every echo. */
  companies?: readonly string[];
}

export function filterEchoes(echoes: readonly DeskEcho[], filter: EchoFilter): DeskEcho[] {
  const groups = filter.groups?.length ? new Set(filter.groups) : null;
  const companies = filter.companies?.length ? new Set(filter.companies) : null;
  return echoes.filter(
    (e) =>
      (filter.slugs === undefined || filter.slugs.has(e.slug)) &&
      (filter.from === undefined || e.day >= filter.from) &&
      (filter.to === undefined || e.day <= filter.to) &&
      (groups === null || groups.has(e.group)) &&
      (companies === null || e.companies.some((c) => companies.has(c))),
  );
}

const byText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function bySlug(echoes: readonly DeskEcho[]): Map<string, DeskEcho[]> {
  const stories = new Map<string, DeskEcho[]>();
  for (const e of echoes) {
    const list = stories.get(e.slug);
    if (list === undefined) stories.set(e.slug, [e]);
    else list.push(e);
  }
  return stories;
}

export interface GroupBar {
  group: string;
  echoes: number;
  stories: number;
}

/** Each group's echoes and the stories they are of, the most echoes first. */
export function groupBars(echoes: readonly DeskEcho[]): GroupBar[] {
  const groups = new Map<string, { echoes: number; stories: Set<string> }>();
  for (const e of echoes) {
    const g = groups.get(e.group) ?? { echoes: 0, stories: new Set<string>() };
    g.echoes += 1;
    g.stories.add(e.slug);
    groups.set(e.group, g);
  }
  return [...groups]
    .map(([group, g]) => ({ group, echoes: g.echoes, stories: g.stories.size }))
    .sort((a, b) => b.echoes - a.echoes || byText(a.group, b.group));
}

export interface GroupLag {
  group: string;
  /** The median hours between a story's first echo and this group's first of it. */
  hours: number;
  stories: number;
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  const upper = sorted[mid] ?? 0;
  return sorted.length % 2 === 1 ? upper : ((sorted[mid - 1] ?? upper) + upper) / 2;
}

/**
 * Who reports early: a group's median hours behind each story's first
 * echo, over the stories two groups or more reported; a group with fewer
 * than `least` such stories is left out. The earliest first.
 */
export function lags(echoes: readonly DeskEcho[], least: number = DESK_ECHOES.stories): GroupLag[] {
  const behind = new Map<string, number[]>();
  for (const story of bySlug(echoes).values()) {
    const first = new Map<string, number>();
    for (const e of story) first.set(e.group, Math.min(first.get(e.group) ?? e.at, e.at));
    if (first.size < 2) continue;
    const start = Math.min(...first.values());
    for (const [group, at] of first) {
      const list = behind.get(group) ?? [];
      list.push((at - start) / 60);
      behind.set(group, list);
    }
  }
  return [...behind]
    .filter(([, hours]) => hours.length >= least)
    .map(([group, hours]) => ({ group, hours: median(hours), stories: hours.length }))
    .sort((a, b) => a.hours - b.hours || b.stories - a.stories || byText(a.group, b.group));
}

/** The steps of a story's first days, as hours from its first echo: 0, 6, 12 and so on. */
export function steps(
  hours: number = DESK_ECHOES.hours,
  step: number = DESK_ECHOES.step,
): number[] {
  return Array.from({ length: Math.ceil(hours / step) }, (_, i) => i * step);
}

/**
 * How long a story stays warm: of all echoes in the stories' first
 * `hours`, the share that came in each step after the story's first one.
 * No echo gives no shares.
 */
export function warmth(
  echoes: readonly DeskEcho[],
  hours: number = DESK_ECHOES.hours,
  step: number = DESK_ECHOES.step,
): number[] {
  const counts = steps(hours, step).map(() => 0);
  let total = 0;
  for (const story of bySlug(echoes).values()) {
    const start = Math.min(...story.map((e) => e.at));
    for (const e of story) {
      const i = Math.floor((e.at - start) / 60 / step);
      if (i < counts.length) {
        counts[i] = (counts[i] ?? 0) + 1;
        total += 1;
      }
    }
  }
  return total === 0 ? [] : counts.map((n) => n / total);
}

export interface Spread {
  slug: string;
  /** How many groups had reported by the end of each step. */
  joined: number[];
  groups: number;
}

/**
 * How a story spread: the groups that had joined by each step of its
 * first `hours`, for the stories the most groups reported (`limit` of
 * them, and only those two groups or more reported).
 */
export function spreads(
  echoes: readonly DeskEcho[],
  limit: number = DESK_ECHOES.spreads,
  hours: number = DESK_ECHOES.hours,
  step: number = DESK_ECHOES.step,
): Spread[] {
  const all: Spread[] = [];
  for (const [slug, story] of bySlug(echoes)) {
    const first = new Map<string, number>();
    for (const e of story) first.set(e.group, Math.min(first.get(e.group) ?? e.at, e.at));
    if (first.size < 2) continue;
    const start = Math.min(...first.values());
    const joined = steps(hours, step).map(
      (from) => [...first.values()].filter((at) => (at - start) / 60 < from + step).length,
    );
    all.push({ slug, joined, groups: first.size });
  }
  return all
    .sort((a, b) => b.groups - a.groups || byText(a.slug, b.slug))
    .slice(0, Math.max(0, limit));
}

/** Each wave's echoes on each of `days`, in their order. */
export function sparks(
  echoes: readonly DeskEcho[],
  days: readonly string[],
): Map<string, number[]> {
  const place = new Map(days.map((d, i) => [d, i]));
  const out = new Map<string, number[]>();
  for (const e of echoes) {
    const i = place.get(e.day);
    if (i === undefined) continue;
    const counts = out.get(e.slug) ?? days.map(() => 0);
    counts[i] = (counts[i] ?? 0) + 1;
    out.set(e.slug, counts);
  }
  return out;
}

/** The days from the first to the last of `days`, every one, as "2026-11-19". */
export function daySpan(days: readonly string[]): string[] {
  const sorted = [...days].sort();
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  if (first === undefined || last === undefined) return [];
  const out: string[] = [];
  const at = new Date(`${first}T00:00:00Z`);
  // A span is a month or two; the limit only stops a wrong date from running on.
  for (let i = 0; i < 400; i += 1) {
    const day = at.toISOString().slice(0, 10);
    out.push(day);
    if (day >= last) break;
    at.setUTCDate(at.getUTCDate() + 1);
  }
  return out;
}

export interface CompanyBar {
  company: string;
  echoes: number;
  stories: number;
}

/** Each company's echoes and the stories they are of, the most echoes first; `order` breaks a tie. */
export function companyBars(
  echoes: readonly DeskEcho[],
  order: readonly string[] = [],
): CompanyBar[] {
  const companies = new Map<string, { echoes: number; stories: Set<string> }>();
  for (const e of echoes) {
    for (const company of e.companies) {
      const c = companies.get(company) ?? { echoes: 0, stories: new Set<string>() };
      c.echoes += 1;
      c.stories.add(e.slug);
      companies.set(company, c);
    }
  }
  const place = (id: string) => {
    const at = order.indexOf(id);
    return at === -1 ? order.length : at;
  };
  return [...companies]
    .map(([company, c]) => ({ company, echoes: c.echoes, stories: c.stories.size }))
    .sort(
      (a, b) =>
        b.echoes - a.echoes || place(a.company) - place(b.company) || byText(a.company, b.company),
    );
}

export interface CompanyShift {
  company: string;
  /** Its echoes in the days before the last ones, and in the last ones. */
  was: number;
  now: number;
}

/** The calendar day `days` after `day`, both as "2026-11-19". */
function dayAfter(day: string, days: number): string {
  const at = Date.parse(`${day}T00:00:00Z`);
  return Number.isNaN(at) ? day : new Date(at + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Who is named more lately: a company's echoes in the `days` days that end
 * on `last`, set against the `days` days before those. The company with
 * the larger of its two counts first; `order` breaks a tie. One named in
 * neither span is left out.
 */
export function shifts(
  echoes: readonly DeskEcho[],
  last: string,
  order: readonly string[] = [],
  days: number = DESK_ECHOES.shift,
): CompanyShift[] {
  const from = dayAfter(last, -(days - 1));
  const before = dayAfter(from, -days);
  const now = companyBars(echoes.filter((e) => e.day >= from && e.day <= last));
  const was = companyBars(echoes.filter((e) => e.day >= before && e.day < from));
  const count = (bars: readonly CompanyBar[], id: string) =>
    bars.find((b) => b.company === id)?.echoes ?? 0;
  const ids = [...new Set([...now, ...was].map((b) => b.company))];
  const place = (id: string) => {
    const at = order.indexOf(id);
    return at === -1 ? order.length : at;
  };
  return ids
    .map((company) => ({ company, was: count(was, company), now: count(now, company) }))
    .sort(
      (a, b) =>
        Math.max(b.was, b.now) - Math.max(a.was, a.now) ||
        place(a.company) - place(b.company) ||
        byText(a.company, b.company),
    );
}
