import {
  type Edition,
  LANGUAGE_TAGS,
  type Language,
  type RankRow,
  type ReadQueries,
  SettingsSchema,
  type SiteMeta,
  type TopicLookup,
} from "@bd/contracts";
import {
  type Frame,
  type Link,
  type Rendered,
  renderAlert,
  renderConfirm,
  renderMonthly,
  renderMorning,
  renderWeekly,
  renderWritten,
  TEMPLATE_FIELDS,
  type TemplateName,
  type WaveLine,
  type WrittenEmail,
} from "@bd/mail";
import { fill, MAIL_STRINGS } from "./mail-strings.ts";
import { firstSentence } from "./sentence.ts";

interface Base {
  lang: Language;
  siteName: string;
  origin: string;
  unsubscribeHref: string;
  manageHref?: string;
  followHref?: (slug: string) => string;
}

function manageOf(input: Base): Link[] {
  return input.manageHref
    ? [{ label: MAIL_STRINGS[input.lang].manage, href: input.manageHref }]
    : [];
}

function followOf(input: Base, slug: string): { follow?: Link } {
  return input.followHref
    ? { follow: { label: MAIL_STRINGS[input.lang].follow, href: input.followHref(slug) } }
    : {};
}

export interface ConfirmInput extends Base {
  href: string;
  hours: number;
  addedBy?: AddedBy;
}

export interface AddedBy {
  operator: string;
  at: number;
  timeZone: string;
}

function topLine(lang: Language, input: Base & { addedBy?: AddedBy }): Frame["top"] {
  const a = input.addedBy;
  if (!a) return undefined;
  return {
    text: fill(MAIL_STRINGS[lang].desk.addedBy, {
      operator: a.operator,
      site: new URL(input.origin).host,
      date: dateShort(a.at, lang, a.timeZone),
    }),
    link: { label: MAIL_STRINGS[lang].unsubscribe, href: input.unsubscribeHref },
  };
}

export interface MorningInput extends Base {
  queries: ReadQueries;
  addedBy?: AddedBy;
  now: number;
  weeklyHref: string;
  risingPercent24h?: number;
  carried?: { ids: ReadonlySet<string>; slugs: ReadonlySet<string> } | null;
}

const DAY_MS = 86_400_000;

const RISING_DEFAULT = SettingsSchema.parse({}).risingPercent24h;

const WEEKLY_WAVES_DEFAULT = SettingsSchema.parse({}).weeklyMailWaves;

export interface WeeklyInput extends Base {
  queries: ReadQueries;
  addedBy?: AddedBy;
  now: number;
  dailyHref: string;
  waves?: number;
}

export interface MonthlyInput extends Base {
  queries: ReadQueries;
  addedBy?: AddedBy;
  period: string;
  waves?: number;
}

const DAY = 86_400_000;

export interface Mail extends Rendered {
  subject: string;
  empty: boolean;
}

function siteLink(origin: string): Link {
  return { label: new URL(origin).host, href: origin };
}

export function confirmEmail(input: ConfirmInput): Promise<Rendered> {
  const {
    morning: _morning,
    weekly: _weekly,
    monthly: _monthly,
    alert: _alert,
    desk: _desk,
    ...s
  } = MAIL_STRINGS[input.lang];
  const top = topLine(input.lang, input);
  return renderConfirm({
    ...s,
    ...(top ? { top } : {}),
    note: fill(s.note, { hours: input.hours }),
    lang: input.lang,
    siteName: input.siteName,
    href: input.href,
    siteHref: input.origin,
    siteLabel: new URL(input.origin).host,
    unsubscribe: s.unsubscribe,
    unsubscribeHref: input.unsubscribeHref,
  });
}

function pageHref(origin: string, meta: SiteMeta, lang: Language, path: string): string {
  const prefix = LANGUAGE_TAGS[lang].toLowerCase();
  return new URL(lang === meta.defaultLanguage ? path : `/${prefix}${path}`, origin).href;
}

function shownSummary(found: TopicLookup | null) {
  if (found?.kind !== "topic") return null;
  const summary = found.topic.summary;
  if (summary.status !== "published" || summary.labels.includes("unverified")) return null;
  return summary;
}

async function waveName(
  queries: ReadQueries,
  row: Pick<RankRow, "slug" | "headlines" | "sourceHeadline">,
  lang: Language,
): Promise<{ title: string; summary: string | null }> {
  const summary = shownSummary(await queries.topic(row.slug));
  if (!summary) return { title: row.sourceHeadline.text, summary: null };
  const own = summary.texts.find((t) => t.lang === lang);
  const headline = row.headlines.find((h) => h.lang === lang);
  return { title: headline?.text ?? row.sourceHeadline.text, summary: own?.body ?? null };
}

function rankedLine(
  place: number,
  name: { title: string; summary: string | null },
  height: number,
  meta: string,
  lang: Language,
): Pick<WaveLine, "height" | "rank" | "title" | "summary" | "meta"> {
  const said = fill(MAIL_STRINGS[lang].alert.meta, { height: whole(height, lang) });
  return {
    height: whole(height, lang),
    rank: whole(place, lang),
    title: name.title,
    ...(name.summary ? { summary: firstSentence(name.summary, lang) } : {}),
    meta: `${said}${lang === "en" ? " " : ""}${meta}`,
  };
}

function whole(n: number, lang: Language): string {
  return new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(n);
}

function dateLong(ms: number, lang: Language, timeZone: string): string {
  return new Intl.DateTimeFormat(lang, { dateStyle: "full", timeZone }).format(ms);
}

function dateShort(ms: number, lang: Language, timeZone: string): string {
  return new Intl.DateTimeFormat(lang, { month: "long", day: "numeric", timeZone }).format(ms);
}

function weekday(ms: number, lang: Language, timeZone: string, form: "short" | "long"): string {
  return new Intl.DateTimeFormat(lang, { weekday: form, timeZone }).format(ms);
}

function dayOf(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone }).format(ms);
}

export async function morningEmail(input: MorningInput): Promise<Mail> {
  const { lang, queries } = input;
  const s = MAIL_STRINGS[lang].morning;
  const meta = await queries.siteMeta();
  const edition = await queries.edition();
  const href = (path: string) => pageHref(input.origin, meta, lang, path);
  const carried = input.carried ?? null;
  const ranking = (edition?.ranking ?? []).filter(
    (row) => carried === null || carried.slugs.has(row.slug),
  );
  const early = (edition?.early ?? []).filter((e) => carried === null || carried.ids.has(e.id));
  const radar = early.some((e) => e.event !== null);
  const launchSince = edition ? Date.parse(edition.startsAt) - DAY_MS : 0;
  const launches = (edition?.launches ?? []).filter(
    (l) => Date.parse(l.firstSeenAt) >= launchSince,
  );
  const top = ranking[0];
  const lead = top ? await waveName(queries, top, lang) : null;
  const n = ranking.length;
  const subject = !top
    ? s.subjectNone
    : fill(n === 1 ? s.subjectOne : s.subject, { n, title: lead?.title ?? "" });

  const change = (row: RankRow) =>
    row.change24h === null
      ? s.changeNew
      : fill(row.change24h >= 0 ? s.changeUp : s.changeDown, {
          pct: whole(Math.abs(row.change24h), lang),
        });
  const rising = input.risingPercent24h ?? RISING_DEFAULT;
  const alsoMeta = (row: RankRow) => {
    const sources = whole(row.sourceCount, lang);
    if (row.change24h === null) return fill(s.alsoNew, { sources });
    if (row.change24h >= rising) return fill(s.alsoRising, { sources });
    if (row.change24h <= -rising) return fill(s.alsoFalling, { sources });
    return fill(s.alsoSteady, { sources });
  };
  const also: WaveLine[] = [];
  for (const [i, row] of ranking.slice(1, 5).entries()) {
    also.push({
      ...rankedLine(i + 2, await waveName(queries, row, lang), row.height, alsoMeta(row), lang),
      href: href(`/topic/${row.slug}`),
      ...followOf(input, row.slug),
    });
  }

  const topOfMail = topLine(lang, input);
  const rendered = await renderMorning({
    ...(topOfMail ? { top: topOfMail } : {}),
    lang,
    subject,
    preview: lead ? fill(s.preview, { title: lead.title }) : s.subjectNone,
    siteName: input.siteName,
    dateline: edition
      ? fill(s.dateline, {
          date: dateLong(Date.parse(edition.startsAt), lang, meta.timeZone),
          time: edition.label,
        })
      : dateLong(input.now, lang, meta.timeZone),
    tag:
      !edition || n === 0
        ? s.tagNone
        : fill(n === 1 ? s.tagOne : s.tag, { n, new: whole(edition.formedToday, lang) }),
    lead:
      top && lead
        ? {
            kicker: s.leadKicker,
            title: lead.title,
            height: whole(top.height, lang),
            summary: lead.summary,
            meta: [
              fill(s.leadMeta, {
                sources: whole(top.sourceCount, lang),
                echoes: whole(top.echoCount, lang),
              }),
              change(top),
              lead.summary ? s.byModel : "",
            ]
              .filter(Boolean)
              .join(" "),
            link: { label: s.read, href: href(`/topic/${top.slug}`) },
            ...followOf(input, top.slug),
          }
        : null,
    also: also.length ? { title: s.alsoTitle, waves: also } : null,
    launches: launches.length
      ? {
          title: s.launchesTitle,
          note: s.launchesNote,
          signals: launches.map((l) => ({
            title: l.sourceHeadline.text,
            meta: fill(l.launchSources === 1 ? s.launchesMeta : s.launchesMetaMany, {
              group: l.groupName,
              sources: whole(l.launchSources, lang),
            }),
            href: l.url,
            ...(() => {
              const note = l.notes.find((x) => x.lang === lang);
              return note === undefined ? {} : { summary: note.text };
            })(),
          })),
        }
      : null,
    early: early.length
      ? {
          title: radar ? s.resonanceTitle : s.earlyTitle,
          note: radar ? s.resonanceNote : s.earlyNote,
          signals: early.map((e) => ({
            title: e.sourceHeadline.text,
            meta: radar
              ? fill(e.sourceCount === 1 ? s.resonanceMetaOne : s.resonanceMeta, {
                  group: e.groupName,
                  sources: whole(e.sourceCount, lang),
                  score: whole(e.event?.early ?? 0, lang),
                })
              : fill(e.sourceCount === 1 ? s.earlyMetaOne : s.earlyMeta, {
                  group: e.groupName,
                  sources: whole(e.sourceCount, lang),
                }),
            href: e.url,
          })),
        }
      : null,
    front: { label: s.front, href: href("/") },
    footer: fill(s.footer, { site: new URL(input.origin).host }),
    links: [
      siteLink(input.origin),
      { label: s.switch, href: input.weeklyHref },
      ...manageOf(input),
      { label: MAIL_STRINGS[lang].unsubscribe, href: input.unsubscribeHref },
    ],
  });
  return { ...rendered, subject, empty: n === 0 && (carried === null || early.length === 0) };
}

async function lastOfDay(queries: ReadQueries, day: string): Promise<Edition | null> {
  const list = await queries.editionList({ day });
  const printed = (list?.slots ?? []).filter((slot) => slot.status === "printed");
  const last = printed.at(-1);
  return last ? queries.edition({ slot: last.slot }) : null;
}

export async function weeklyEmail(input: WeeklyInput): Promise<Mail> {
  const { lang, queries } = input;
  const s = MAIL_STRINGS[lang].weekly;
  const meta = await queries.siteMeta();
  const tz = meta.timeZone;
  const href = (path: string) => pageHref(input.origin, meta, lang, path);

  const days = Array.from({ length: 7 }, (_, i) => input.now - (7 - i) * DAY);
  const editions = await Promise.all(days.map((ms) => lastOfDay(queries, dayOf(ms, tz))));
  const counts = editions.map((e) => e?.formedToday ?? 0);
  const formed = counts.reduce((a, b) => a + b, 0);

  const waves = new Map<string, { row: RankRow; peak: number; at: number; up: boolean }>();
  editions.forEach((e, i) => {
    const seen = new Set<string>();
    for (const row of e?.ranking ?? []) {
      seen.add(row.slug);
      const was = waves.get(row.slug);
      if (!was || row.height > was.peak)
        waves.set(row.slug, { row, peak: row.height, at: i, up: true });
      else was.up = true;
    }
    if (e) for (const [slug, w] of waves) if (!seen.has(slug)) w.up = false;
  });
  const latest = [...editions].reverse().find((e) => e !== null) ?? null;
  const up = latest ? latest.ranking.length : 0;
  const tallest: WaveLine[] = [];
  for (const [i, w] of [...waves.values()]
    .sort((a, b) => b.peak - a.peak)
    .slice(0, input.waves ?? WEEKLY_WAVES_DEFAULT)
    .entries()) {
    const day = weekday(days[w.at] as number, lang, tz, "long");
    tallest.push({
      ...rankedLine(
        i + 1,
        await waveName(queries, w.row, lang),
        w.peak,
        fill(w.up ? s.peakedUp : s.peakedFlat, { day }),
        lang,
      ),
      href: href(`/topic/${w.row.slug}`),
      ...followOf(input, w.row.slug),
    });
  }
  const roughest = counts.indexOf(Math.max(...counts));

  const from = days[0] as number;
  const range = { from: dateShort(from, lang, tz), to: dateShort(days[6] as number, lang, tz) };
  const subject = fill(s.subject, { formed: whole(formed, lang) });
  const topOfMail = topLine(lang, input);
  const rendered = await renderWeekly({
    ...(topOfMail ? { top: topOfMail } : {}),
    lang,
    subject,
    preview: fill(s.preview, range),
    siteName: input.siteName,
    dateline: fill(s.dateline, { date: dateLong(input.now, lang, tz), ...range }),
    tag: fill(s.tag, { formed: whole(formed, lang), up: whole(up, lang) }),
    sea: {
      title: s.seaTitle,
      text:
        formed === 0
          ? s.seaQuiet
          : fill(s.seaText, {
              day: weekday(days[roughest] as number, lang, tz, "long"),
              n: whole(counts[roughest] as number, lang),
            }),
      days: days.map((ms, i) => ({
        name: weekday(ms, lang, tz, "short"),
        count: counts[i] as number,
        label: whole(counts[i] as number, lang),
      })),
    },
    tallest: tallest.length ? { title: s.tallestTitle, waves: tallest } : null,
    now: { label: s.now, href: href("/") },
    footer: fill(s.footer, { site: new URL(input.origin).host }),
    links: [
      siteLink(input.origin),
      { label: s.switch, href: input.dailyHref },
      ...manageOf(input),
      { label: MAIL_STRINGS[lang].unsubscribe, href: input.unsubscribeHref },
    ],
  });
  return { ...rendered, subject, empty: waves.size === 0 };
}

export interface WrittenContent {
  template: string;
  subject: string;
  versions: Record<string, Record<string, string>>;
}

export interface WrittenInput extends Base {
  content: WrittenContent;
  addedBy?: AddedBy;
}

const isTemplate = (name: string): name is TemplateName => Object.hasOwn(TEMPLATE_FIELDS, name);

function hasWords(fields: Record<string, string> | undefined, template: TemplateName): boolean {
  return TEMPLATE_FIELDS[template].fields.some((f) => (fields?.[f] ?? "").trim() !== "");
}

export function writtenMissing(content: WrittenContent): string[] {
  const missing: string[] = [];
  if (content.subject.trim() === "") missing.push("subject");
  if (!isTemplate(content.template)) return [...missing, "template"];
  const en = content.versions.en ?? {};
  for (const f of TEMPLATE_FIELDS[content.template].required) {
    if ((en[f] ?? "").trim() === "") missing.push(f);
  }
  return missing;
}

function buttonOf(fields: Record<string, string>): Link | null {
  const label = (fields.buttonLabel ?? "").trim();
  const href = (fields.buttonHref ?? "").trim();
  if (label === "" || !/^https?:\/\/\S+$/i.test(href)) return null;
  return { label, href };
}

export async function writtenEmail(input: WrittenInput): Promise<Mail> {
  const { content } = input;
  const template: TemplateName = isTemplate(content.template) ? content.template : "notice";
  const own = content.versions[input.lang];
  const lang: Language = hasWords(own, template) ? input.lang : "en";
  const en = content.versions.en ?? {};
  const fields: Record<string, string> = { ...en };
  if (lang !== "en") {
    for (const [name, value] of Object.entries(own ?? {})) {
      if (value.trim() !== "") fields[name] = value;
    }
  }
  const s = MAIL_STRINGS[lang].desk;
  const get = (name: string) => (fields[name] ?? "").trim();
  const subject = (fields.subject ?? "").trim() || content.subject.trim();
  const top = topLine(lang, input);
  const frame = {
    ...(top ? { top } : {}),
    lang,
    subject,
    preview: get("headline") || get("greeting") || subject,
    siteName: input.siteName,
    footer: fill(s.footer, { site: new URL(input.origin).host }),
    links: [
      siteLink(input.origin),
      { label: MAIL_STRINGS[lang].unsubscribe, href: input.unsubscribeHref },
    ],
  };
  const written = {
    ...frame,
    headline: get("headline"),
    message: fields.message ?? "",
    button: buttonOf(fields),
  };
  let email: WrittenEmail;
  if (template === "letter") {
    email = {
      template,
      data: {
        ...frame,
        greeting: get("greeting"),
        message: fields.message ?? "",
        signoff: get("signoff") || s.signoff,
      },
    };
  } else if (template === "correction") {
    email = {
      template,
      data: {
        ...written,
        tag: s.correctionTag,
        wroteLabel: s.wrote,
        wrote: get("wrote"),
        shouldLabel: s.should,
        should: get("should"),
      },
    };
  } else {
    email = {
      template,
      data: { ...written, tag: template === "notice" ? s.noticeTag : s.announceTag },
    };
  }
  return { ...(await renderWritten(email)), subject, empty: false };
}

export async function monthlyEmail(input: MonthlyInput): Promise<Mail> {
  const { lang, queries } = input;
  const s = MAIL_STRINGS[lang].monthly;
  const meta = await queries.siteMeta();
  const tz = meta.timeZone;
  const href = (path: string) => pageHref(input.origin, meta, lang, path);
  const report = await queries.report({
    kind: "monthly",
    period: input.period,
    limit: input.waves ?? WEEKLY_WAVES_DEFAULT,
  });
  const from = report ? Date.parse(report.from) : Date.parse(`${input.period}-01T12:00:00Z`);
  const month = new Intl.DateTimeFormat(lang, {
    year: "numeric",
    month: "long",
    timeZone: tz,
  }).format(from);
  const up = report?.waveCount ?? 0;
  const formed = report?.formedCount ?? 0;

  const tallest: WaveLine[] = [];
  for (const [i, w] of (report?.waves ?? []).entries()) {
    const date = dateShort(Date.parse(w.peakAt), lang, tz);
    tallest.push({
      ...rankedLine(
        i + 1,
        await waveName(queries, w, lang),
        w.peak,
        fill(w.formed ? s.peakedFormed : s.peaked, { date }),
        lang,
      ),
      href: href(`/topic/${w.slug}`),
      ...followOf(input, w.slug),
    });
  }
  const written = report?.guide?.texts.find((t) => t.lang === lang) ?? null;

  const subject = fill(s.subject, { month, formed: whole(formed, lang) });
  const topOfMail = topLine(lang, input);
  const rendered = await renderMonthly({
    ...(topOfMail ? { top: topOfMail } : {}),
    lang,
    subject,
    preview: fill(s.preview, { month }),
    siteName: input.siteName,
    dateline: fill(s.dateline, { month }),
    tag: fill(s.tag, { up: whole(up, lang), formed: whole(formed, lang) }),
    guide: written
      ? { title: written.title, paragraphs: written.paragraphs.map((p) => p.text) }
      : null,
    tallest: tallest.length ? { title: s.tallestTitle, waves: tallest } : null,
    report: {
      label: fill(s.report, { month }),
      href: href(`/reports/monthly/${input.period}`),
    },
    footer: fill(s.footer, { site: new URL(input.origin).host }),
    links: [
      siteLink(input.origin),
      ...manageOf(input),
      { label: MAIL_STRINGS[lang].unsubscribe, href: input.unsubscribeHref },
    ],
  });
  return { ...rendered, subject, empty: up === 0 };
}

export interface AlertLine {
  trigger: "category" | "rising" | "corrected" | "withdrawn";
  slug: string;
  category: string | null;
}

export interface AlertInput extends Base {
  queries: ReadQueries;
  addedBy?: AddedBy;
  lines: readonly AlertLine[];
  manageHref: string;
  perDay?: number;
}

export async function alertEmail(input: AlertInput): Promise<Mail> {
  const { lang, queries } = input;
  const s = MAIL_STRINGS[lang].alert;
  const meta = await queries.siteMeta();
  const href = (path: string) => pageHref(input.origin, meta, lang, path);
  const groups = new Map<string, WaveLine[]>();
  const seen = new Set<string>();
  let first: string | null = null;
  for (const line of input.lines) {
    let found = await queries.topic(line.slug);
    if (found?.kind === "redirect") found = await queries.topic(found.to);
    if (found?.kind !== "topic") continue;
    const topic = found.topic;
    const shown = shownSummary(found);
    const title =
      shown === null
        ? topic.sourceHeadline.text
        : (topic.headlines.find((h) => h.lang === lang)?.text ?? topic.sourceHeadline.text);
    const body = shown?.texts.find((x) => x.lang === lang)?.body;
    const sentence = body === undefined ? "" : firstSentence(body, lang);
    const group =
      line.trigger === "category"
        ? fill(s.formedIn, { category: s.categories[line.category ?? ""] ?? line.category ?? "" })
        : s[line.trigger];
    const key = `${group}\u0000${topic.slug}`;
    if (seen.has(key)) continue;
    seen.add(key);
    first ??= title;
    const waves = groups.get(group) ?? [];
    waves.push({
      height: whole(topic.height, lang),
      dot: true,
      title,
      ...(sentence === "" ? {} : { summary: sentence }),
      meta: fill(s.line, {
        height: whole(topic.height, lang),
        sources: whole(topic.sourceCount, lang),
      }),
      href: href(`/topic/${topic.slug}`),
      ...(line.trigger === "category" ? followOf(input, topic.slug) : {}),
    });
    groups.set(group, waves);
  }
  const n = [...groups.values()].reduce((a, w) => a + w.length, 0);
  const subject =
    n === 1
      ? fill(s.subjectOne, { title: first ?? "" })
      : fill(s.subject, { n: whole(n, lang), title: first ?? "" });
  const topOfMail = topLine(lang, input);
  const rendered = await renderAlert({
    ...(topOfMail ? { top: topOfMail } : {}),
    lang,
    subject,
    preview: fill(s.preview, { title: first ?? "" }),
    siteName: input.siteName,
    tag: fill(s.tag, { n: whole(n, lang) }),
    intro: fill(s.intro, { n: whole(n, lang) }),
    groups: [...groups].map(([title, waves]) => ({ title, waves })),
    ...(input.perDay === undefined ? {} : { note: fill(s.note, { n: whole(input.perDay, lang) }) }),
    manage: { label: s.manage, href: input.manageHref },
    footer: fill(s.footer, { site: new URL(input.origin).host }),
    links: [
      siteLink(input.origin),
      { label: MAIL_STRINGS[lang].unsubscribe, href: input.unsubscribeHref },
    ],
  });
  return { ...rendered, subject, empty: n === 0 };
}
