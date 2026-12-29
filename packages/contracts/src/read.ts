/**
 * Read contracts: the shapes the public site reads (issue #162).
 * These are not the tables (that is #17); they are what a page receives.
 * The fixture query layer (`@bd/fixtures`), the database query layer (#57)
 * and `/api/v1` (#68) all return exactly these shapes.
 *
 * Rules that hold in every read model:
 * - Sources are cited by echo id. The only URLs are echo URLs, mapped by code
 *   from stored echoes; no model-written URL or source name appears (ADR 0003).
 * - Wave state, height and rank are computed by code, never by a model.
 * - Every text field carries the language it is in.
 */
import { z } from "zod";
import {
  BeatsDirectorySchema,
  CanonicalOriginSchema,
  CategoryKeySchema,
  ContactEmailSchema,
  DocsUrlSchema,
  SisterBeatSchema,
  SocialLinkSchema,
  SourceRepositorySchema,
} from "./model.ts";
import { EDITION_DAYS_MAX, EventStateSchema, LanguageSchema } from "./shared.ts";

// ---------------------------------------------------------------- primitives

/** An instant with its UTC offset, e.g. "2026-11-19T14:00:00+09:00". */
export const InstantSchema = z.iso.datetime({ offset: true });
/** A calendar day in the site's time zone, e.g. "2026-11-19". */
export const DaySchema = z.iso.date();
/** A run slot id as produced by `slotId` in `@bd/core`, e.g. "20261119T0500" (UTC). */
export const SlotSchema = z.string().regex(/^\d{8}T\d{4}$/);
export const SlugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const IdSchema = z.string().min(1);
/** A height computed by `@bd/core`. */
export const HeightSchema = z.number().nonnegative();
/** Percent change over 24 hours; null when the wave did not exist 24 hours ago. */
export const Change24hSchema = z.number().nullable();

/** Text in one of the site's languages, written by the site or its summary model. */
export const LocalizedTextSchema = z.object({
  lang: LanguageSchema,
  text: z.string().min(1),
});
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

/** Text exactly as a source published it, in its own language (BCP 47, "und" if unknown). */
export const OriginalTextSchema = z.object({
  lang: z.string().min(2).max(35),
  text: z.string().min(1),
});
export type OriginalText = z.infer<typeof OriginalTextSchema>;

export const WaveStateSchema = z.enum(["up", "flat"]);

/**
 * A topic as a radar event (ADR 0038), as computed for one run by
 * `@breakerdelta/radar`'s `evaluate`: never by a model. Null where the run
 * computed no radar result (before migration 0024, or an imported topic).
 *
 * - `state`: the five states.
 * - `early`: the early score, 0 to 100: worth seeing before everyone else.
 * - `heat`: how loud it is now; 0 or more, no upper bound.
 * - `leadHours`: first sighting to the first mainstream outlet (L2); null
 *   until one carries it.
 * - `toWaveHours`: first sighting to becoming a wave (L1); null while it
 *   never was one.
 * - `rising`: a wave gaining participants fast.
 */
export const EventFactsSchema = z.object({
  state: EventStateSchema,
  early: z.number().min(0).max(100),
  heat: z.number().nonnegative(),
  leadHours: z.number().nullable(),
  toWaveHours: z.number().nonnegative().nullable(),
  rising: z.boolean(),
});
export type EventFacts = z.infer<typeof EventFactsSchema>;
/** Missing in a reply from a site before ADR 0038, so it defaults to null. */
const EventField = EventFactsSchema.nullable().default(null);
export const SeaStateSchema = z.enum(["flat", "calm", "moderate", "choppy"]);

/**
 * How a topic is named on a page. `headlines` are model-written, one per
 * language, and may be empty (no summary, or the site writes none).
 * `sourceHeadline` is the first source's own headline and is always present.
 */
const TopicNameFields = {
  slug: SlugSchema,
  headlines: z.array(LocalizedTextSchema),
  shortTitles: z.array(LocalizedTextSchema),
  sourceHeadline: OriginalTextSchema,
};

/** A topic as a one-line reference on another page. */
export const TopicRefSchema = z.object({
  ...TopicNameFields,
  state: WaveStateSchema,
  height: HeightSchema,
  change24h: Change24hSchema,
});
export type TopicRef = z.infer<typeof TopicRefSchema>;

/**
 * A news image (ADR 0031): the preview image the publisher offers, hotlinked.
 * `url` was found and checked by code, never written by a model; `host` is
 * taken by code from the echo's URL for the credit line; `echoId` is the echo
 * it belongs to and `echoUrl` that echo's own URL, which the credit links
 * to. Width and height when known.
 */
export const ImageSchema = z.object({
  url: z.url({ protocol: /^https$/ }),
  host: z.string().min(1),
  echoId: IdSchema,
  echoUrl: z.url({ protocol: /^https?$/ }),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
});
export type Image = z.infer<typeof ImageSchema>;

/** The wave an echo belongs to, as shown next to the echo. */
export const EchoWaveSchema = z.object({
  slug: SlugSchema,
  shortTitles: z.array(LocalizedTextSchema),
  height: HeightSchema,
});

/** One echo, cited by id. The URL is the echo's own, mapped by code. */
export const EchoItemSchema = z.object({
  id: IdSchema,
  groupId: IdSchema,
  groupName: z.string().min(1),
  url: z.url(),
  title: OriginalTextSchema,
  firstSeenAt: InstantSchema,
  /** The topic the echo belongs to when that topic is a wave; null otherwise. */
  wave: EchoWaveSchema.nullable(),
  /** The echo's own image (ADR 0031); null when it has none or `newsImages` is off. */
  image: ImageSchema.nullable(),
});
export type EchoItem = z.infer<typeof EchoItemSchema>;

// ----------------------------------------------------------------- site meta

export const SiteMetaSchema = z.object({
  siteName: z.string().min(1),
  languages: z.array(LanguageSchema).min(1),
  defaultLanguage: LanguageSchema,
  /** IANA time zone used for labels, days and mail send time. */
  timeZone: z.string().min(1),
  /** Null before the first scan. */
  lastRunAt: InstantSchema.nullable(),
  lastSlot: SlotSchema.nullable(),
  nextRunAt: InstantSchema,
  runIntervalMinutes: z.number().int().min(15),
  /** The `unsubscribedDeleteDays` setting: the days the privacy page says an unsubscribed address is kept (#467). */
  unsubscribedDeleteDays: z.number().int().min(1),
  /** The `pendingDeleteHours` setting: the hours the privacy page says an unconfirmed address is kept (#467). */
  pendingDeleteHours: z.number().int().min(1),
  /**
   * When one of the three values the privacy page states (the two above and
   * `mailBouncesToStop`) last changed, by `settings_history`; null when none
   * has changed since the defaults were stored. The page's "Last updated"
   * is the later of this day and the day its text last changed (#467).
   */
  privacyChangedAt: InstantSchema.nullable(),
  /** The `mailBouncesToStop` setting: bounces in a row after which the privacy page says mail stops (#467). */
  mailBouncesToStop: z.number().int().min(1),
  /** The `tideMinWaves` setting: the tide table band needs at least this many waves formed today. */
  tideMinWaves: z.number().int().min(1),
  /** The `indexShown` setting: the least waves the latest front page lists. */
  indexShown: z.number().int().min(1).max(100),
  /** The `indexFillRows` setting: the most waves the front page lists; 0, never more than `indexShown`. */
  indexFillRows: z.number().int().min(0).max(100),
  /** The `siteCacheSeconds` setting: how long the site serves a cached page without a purge (#70). */
  siteCacheSeconds: z.number().int().min(0).max(60),
  /** The `siteSharedCacheSeconds` setting (ADR 0027): a page's age bound in the shared cache on Cloudflare; 0, none. */
  siteSharedCacheSeconds: z.number().int().min(0).max(86400),
  /** The `apiRateLimit` setting: requests one client may make to `/api/v1` per minute (#68). */
  apiRateLimit: z.number().int().min(1),
  /** The `newsImages` setting (ADR 0031): pages draw image frames, and the site allows images from other hosts. */
  newsImages: z.boolean(),
  /** False when no summary writer is set up: pages show sources' own headlines only. */
  summariesEnabled: z.boolean(),
  mail: z.object({ enabled: z.boolean() }),
  /** The `sisterBeats` setting (ADR 0026, section 11; #491): the masthead's beat menu and the footer's list. */
  sisterBeats: z.array(SisterBeatSchema).max(8),
  /** The `beatsDirectory` setting (#491): where "All beats" links to; empty, no such link. */
  beatsDirectory: BeatsDirectorySchema,
  /** The `docsUrl` setting (#564): where the footer's "Docs" link goes; empty, no such link. */
  docsUrl: DocsUrlSchema,
  /** The `sourceRepository` setting: where the footer's "GitHub" link goes; empty, no such link. */
  sourceRepository: SourceRepositorySchema,
  /** The `socialX` setting: the account on X the footer links to; empty, no such link. */
  socialX: SocialLinkSchema,
  /** The `privacyEmail` setting: the address the privacy page names; empty, none. */
  privacyEmail: ContactEmailSchema,
  /** The `correctionsEmail` setting: the address the terms page names; empty, none. */
  correctionsEmail: ContactEmailSchema,
  /**
   * The `canonicalOrigin` setting (#338): the origin share cards, `og:image`,
   * the canonical link and `og:url` use, and the only one where pages are
   * indexed (#647); empty, the request's, and no page is indexed.
   */
  canonicalOrigin: CanonicalOriginSchema,
  /**
   * The visit counters that count (#155): each one's ID when it is switched
   * on with an ID in the settings, else null. Google Analytics loads only
   * after the visitor allows it.
   */
  analytics: z.object({
    googleAnalytics: z.string().min(1).nullable(),
    umami: z.string().min(1).nullable(),
    plausible: z.string().min(1).nullable(),
  }),
  /**
   * The counters' scripts: the `umamiScriptUrl` and `plausibleScriptUrl`
   * settings, or the hosted services' when they are empty. Used only while
   * the counter is on (`analytics`).
   */
  counterScripts: z.object({ umami: z.string().url(), plausible: z.string().url() }),
});
export type SiteMeta = z.infer<typeof SiteMetaSchema>;

// ------------------------------------------------------------------- edition

/** Ranks of an edition whose rows carry their summary (`RankRow.summaries`): the front page's lead and stories are among them. */
export const EDITION_SUMMARIES = 20;

export const RankRowSchema = z.object({
  ...TopicNameFields,
  rank: z.number().int().positive(),
  height: HeightSchema,
  change24h: Change24hSchema,
  sourceCount: z.number().int().positive(),
  echoCount: z.number().int().positive(),
  state: WaveStateSchema,
  formedAt: InstantSchema,
  /** Heights at the finished runs of the last `trendHours`, oldest first, ending at this run. */
  trend: z.array(HeightSchema).min(1),
  /** The wave's image, chosen by code (ADR 0031, section 4); null when none, hidden, or `newsImages` is off. */
  image: ImageSchema.nullable(),
  /** The topic as a radar event at this run (ADR 0038). */
  event: EventField,
  /**
   * The topic's category (#655): the key the assign model gave it when the
   * topic was made, or the categorize step later (ADR 0044), one of
   * `topicCategories` then; null when it has none.
   * Missing in an edition from a site before this field, so it defaults
   * to null.
   */
  category: CategoryKeySchema.nullable().default(null),
  /**
   * The body of the topic's latest published summary as of this run, per
   * language: the version `headlines` are the titles of, withheld when they
   * are. Only the first `EDITION_SUMMARIES` ranks carry it, so an edition
   * stays small; empty for the rest, for a wave with no summary, and in an
   * edition from a site before this field.
   */
  summaries: z.array(LocalizedTextSchema).default([]),
});
export type RankRow = z.infer<typeof RankRowSchema>;

export const TideEntrySchema = z.object({
  slug: SlugSchema,
  formedAt: InstantSchema,
  height: HeightSchema,
});

/**
 * An early signal (#677): a topic that is not a wave yet, whose attention
 * score reached `earlyThreshold`. Unconfirmed: it has no summary and no
 * model text, so it is named by its first echo's own headline, and links
 * to that echo (invariant 2: the URL is the echo's, mapped by code).
 */
export const EarlySignalSchema = z.object({
  id: IdSchema,
  /** The title of the topic's first echo, as `RankRow.sourceHeadline`. */
  sourceHeadline: OriginalTextSchema,
  /** That echo's URL. */
  url: z.url({ protocol: /^https?$/ }),
  /** The fetch group that echo came from. */
  groupName: z.string().min(1),
  /** When Breaker Delta first saw the topic. */
  firstSeenAt: InstantSchema,
  /** Independent sources (participants) so far: fewer than `waveThreshold`. */
  sourceCount: z.number().int().positive(),
  echoCount: z.number().int().positive(),
  /** The attention score of its latest round, 0 to 100 (`roundScore`). */
  score: z.number().int().min(0).max(100),
  /** The topic as a radar event at this run (ADR 0038). */
  event: EventField,
});
export type EarlySignal = z.infer<typeof EarlySignalSchema>;

/**
 * A launch (the new launches lane (新品), owner 2026-12-21): something new to try, seen in
 * a first-hand launch group (`launchGroups`). Not a wave: one source is
 * enough. Code picks and ranks it (`launchesAt` in `@bd/queries`); it shows
 * the echo's own title and links to the echo's URL (invariant 2).
 */
export const LaunchSchema = z.object({
  /** The echo's id. */
  id: IdSchema,
  /** The echo's own title, as `RankRow.sourceHeadline`. */
  sourceHeadline: OriginalTextSchema,
  url: z.url({ protocol: /^https?$/ }),
  /** The fetch group it came from. */
  groupName: z.string().min(1),
  firstSeenAt: InstantSchema,
  /** The source's own count (points, stars, likes) at this run; null when it gives none. */
  heat: z.number().nonnegative().nullable(),
  /** Launch groups that carry its topic by this run, 1 when it has no topic yet. */
  launchSources: z.number().int().positive(),
  /** Its topic's slug when the topic is a wave by this run, else null. */
  waveSlug: z.string().min(1).nullable(),
  /**
   * One line on what it is and how to try it, per language, that a model
   * wrote and code checked (the launch-notes step); empty with none yet.
   */
  notes: z.array(LocalizedTextSchema).default([]),
});
export type Launch = z.infer<typeof LaunchSchema>;

/**
 * One run as the UI shows it: an "edition" is a display name for a run's time
 * slot (ADR 0015). Nothing here assumes a 60-minute interval.
 */
export const EditionSchema = z.object({
  slot: SlotSchema,
  startsAt: InstantSchema,
  /** The slot's local time in the site's time zone, e.g. "14:00". */
  label: z.string().regex(/^\d{2}:\d{2}$/),
  /**
   * The edition's number, counted from the site's first kept run (the
   * `issues` table): the dateline's "No. 13". Null for a run numbered by
   * nothing, and in an edition from a site before the count.
   */
  issue: z.number().int().positive().nullable().default(null),
  seaState: SeaStateSchema,
  waveCount: z.number().int().nonnegative(),
  formedToday: z.number().int().nonnegative(),
  /** Every wave that is up, tallest first. */
  ranking: z.array(RankRowSchema),
  /** Waves formed today, by the time they formed. Each slug is in `ranking`. */
  tideTable: z.array(TideEntrySchema),
  /**
   * Early signals as of this run (#677), highest score first, at most
   * `earlyShown`: topics never a wave, seen within `staleHours`, whose
   * latest attention round reached `earlyThreshold`. Missing in an
   * edition from a site before #677 (the landing page reads other beats'),
   * so it defaults to none.
   */
  early: z.array(EarlySignalSchema).max(20).default([]),
  /**
   * Launches as of this run (the new launches lane (新品)), at most `launchShown`. Missing
   * in an edition from a site before it, so it defaults to none.
   */
  launches: z.array(LaunchSchema).max(30).default([]),
});
export type Edition = z.infer<typeof EditionSchema>;

// -------------------------------------------------------------- edition list

export const EditionSlotSchema = z.object({
  slot: SlotSchema,
  startsAt: InstantSchema,
  label: z.string().regex(/^\d{2}:\d{2}$/),
  /** printed: the run finished; missed: no run for this slot; upcoming: not yet. */
  status: z.enum(["printed", "missed", "upcoming"]),
  waveCount: z.number().int().nonnegative(),
  /** Up to three tallest waves of that run; `formedToday` colours the bar. */
  top: z.array(z.object({ height: HeightSchema, formedToday: z.boolean() })).max(3),
});

export const EditionListSchema = z.object({
  day: DaySchema,
  /**
   * The last days, newest first, and whether any edition exists on each: as
   * many as the `editionDays` setting. The contract checks in `@bd/fixtures`
   * hold a query layer to its own setting.
   */
  days: z
    .array(z.object({ day: DaySchema, exists: z.boolean() }))
    .min(1)
    .max(EDITION_DAYS_MAX),
  /** Every slot of the day in order, including empty ones. */
  slots: z.array(EditionSlotSchema),
});
export type EditionList = z.infer<typeof EditionListSchema>;

// ------------------------------------------------------------------ coverage

/** The days `coverage` looks back when none is named, and the most it may. */
export const COVERAGE_DAYS = 31;
export const COVERAGE_DAYS_MAX = 62;
/** The most echoes `coverage` lists; the newest are kept. */
export const COVERAGE_ECHOES_MAX = 6000;

/**
 * One echo of a wave, as the data page counts it (owner's prototype,
 * 2026-12-27): which wave, which fetch group, and when Breaker Delta first
 * saw it, and which companies its title names (code matches the title
 * against the `companies` setting). No title, no address and no model text:
 * the page counts echoes, it does not list them.
 */
export const CoverageEchoSchema = z.object({
  slug: SlugSchema,
  groupId: IdSchema,
  firstSeenAt: InstantSchema,
  /** The ids of the companies its title names (the `companies` setting), in the setting's order. */
  companies: z.array(z.string().min(1)).default([]),
});

/** A company an echo of the span names: its id, and its name as `CompanySchema` has it. */
export const CoverageCompanySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  zh: z.string().min(1).optional(),
  zhHant: z.string().min(1).optional(),
});

/**
 * The echoes of the topics that were ever a wave, first seen in the days
 * `from` to `to` (calendar days in the site's time zone, both included; `to`
 * is the latest run's day), newest first. An echo of a topic merged away
 * counts for the topic it was merged into. `truncated` says that the span
 * holds more than `COVERAGE_ECHOES_MAX` and the oldest were left out.
 */
export const CoverageSchema = z.object({
  from: DaySchema,
  to: DaySchema,
  echoes: z.array(CoverageEchoSchema).max(COVERAGE_ECHOES_MAX),
  truncated: z.boolean(),
  /** The companies the echoes name, in the setting's order; one no echo names is not listed. */
  companies: z.array(CoverageCompanySchema).default([]),
});
export type Coverage = z.infer<typeof CoverageSchema>;

// -------------------------------------------------------------- waves formed

/**
 * A wave forming (the `wave_formed` event, ADR 0014), as the Atom feed lists
 * it. The Changes page and its read model were removed (ADR 0034); this is
 * the part of them the feed reads.
 */
export const FormedWaveSchema = z.object({
  id: IdSchema,
  at: InstantSchema,
  topic: TopicRefSchema,
  /** One line written by code, e.g. "Formed with 4 independent sources." */
  detail: z.array(LocalizedTextSchema).min(1),
});
export type FormedWave = z.infer<typeof FormedWaveSchema>;

export const WavesFormedSchema = z.object({
  /** Newest first, at most the `limit` asked for. */
  waves: z.array(FormedWaveSchema),
});
export type WavesFormed = z.infer<typeof WavesFormedSchema>;

// -------------------------------------------------------------------- report

/** A report's kind (owner, 2026-12-20): a day's, a week's or a month's. */
export const ReportKindSchema = z.enum(["daily", "weekly", "monthly"]);
export type ReportKind = z.infer<typeof ReportKindSchema>;

/**
 * A report's period in the site's time zone: a daily report's day
 * ("2026-12-19"), a weekly report's Monday ("2026-12-14") or a monthly
 * report's month ("2026-12").
 */
export const ReportPeriodSchema = z.union([DaySchema, z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)]);

/** The most waves a report lists. */
export const REPORT_WAVES_MAX = 50;

/** Waves of a report, by peak, that carry their summary (`ReportWave.summaries`): the ones its page writes out in full. */
export const REPORT_SUMMARIES = 20;

/** Periods before a report's own that it names (`Report.recent`). */
export const REPORT_RECENT = 6;

/**
 * Periods on each side of a report's own that its archive names
 * (`Report.archive`, owner, 2026-12-21): a month of days, a quarter of
 * weeks, half a year of months.
 */
export const REPORT_ARCHIVE_SPAN = { daily: 31, weekly: 13, monthly: 6 } as const;

/** The most periods a report's archive names: its own and the span on each side. */
export const REPORT_ARCHIVE = 2 * REPORT_ARCHIVE_SPAN.daily + 1;

/** A period in a report's archive, and the wave that led it. */
export const ReportArchiveEntrySchema = z.object({
  period: ReportPeriodSchema,
  /**
   * The tallest wave at the period's runs, as the report's own lead, named
   * as it stands now; null when that topic is no longer on the site.
   */
  lead: z.object(TopicNameFields).nullable(),
  /**
   * Topics that were up at a run in the period, and the tallest any stood
   * (owner's prototype of the back issues, 2026-12-28: "60 waves, tallest
   * 173"). Counted from the runs' own rows, a topic merged away as itself,
   * so a period's count may be a few over its report's `waveCount`. Missing
   * in a reply from a site before these fields: 0 and null.
   */
  waveCount: z.number().int().nonnegative().default(0),
  peak: HeightSchema.nullable().default(null),
});
export type ReportArchiveEntry = z.infer<typeof ReportArchiveEntrySchema>;

/** A wave in a report: the topic as it is named now, and its peak in the period. */
export const ReportWaveSchema = z.object({
  ...TopicNameFields,
  /** The tallest it stood at a run in the period. */
  peak: HeightSchema,
  /** That run's start; the first when it stood so tall at several. */
  peakAt: InstantSchema,
  /** Whether it formed in the period. */
  formed: z.boolean(),
  /** The topic's category (#655), as `RankRow.category`. */
  category: CategoryKeySchema.nullable(),
  /**
   * The topic's independent sources and echoes as of the latest run; 0 in a
   * reply from a site before these fields.
   */
  sourceCount: z.number().int().nonnegative().default(0),
  echoCount: z.number().int().nonnegative().default(0),
  /**
   * The body of the topic's latest published summary per language, as
   * `RankRow.summaries`. Only the first `REPORT_SUMMARIES` waves carry it.
   */
  summaries: z.array(LocalizedTextSchema).default([]),
  /**
   * The wave's image, chosen as for its ranking row (ADR 0031) as of the
   * board's run; null when none, hidden, or `newsImages` is off, and for
   * every wave after the first `REPORT_SUMMARIES`.
   */
  image: ImageSchema.nullable().default(null),
});
export type ReportWave = z.infer<typeof ReportWaveSchema>;

/** One paragraph of a report's guide, and the waves it is about, by slug. */
export const ReportGuideParagraphSchema = z.object({
  text: z.string().min(1),
  /** The cited waves that are still on the site, in the order cited. */
  waves: z.array(SlugSchema),
});

/**
 * A report's guide (ADR 0039): the article a model wrote to lead a reader
 * through the period, from the waves' published summaries. The latest
 * version that passed code's checks; a new version is a new row
 * (invariant 4).
 */
export const ReportGuideSchema = z.object({
  /** One text per language of the site that the version was written in. */
  texts: z.array(
    z.object({
      lang: LanguageSchema,
      title: z.string().min(1),
      paragraphs: z.array(ReportGuideParagraphSchema).min(1),
    }),
  ),
  /** When this version was written. */
  at: InstantSchema,
  /** Whether the period was over when it was written: the last version. */
  final: z.boolean(),
});
export type ReportGuide = z.infer<typeof ReportGuideSchema>;

/**
 * A report (owner, 2026-12-20, "先出规则汇总版"): what code can say of a
 * period from the runs' own records. Every figure is read from
 * `wave_points` and `topics`; nothing is decided here (invariant 1). The
 * only model text is the waves' published summaries and the `guide`.
 */
export const ReportSchema = z.object({
  kind: ReportKindSchema,
  period: ReportPeriodSchema,
  /** The period's first instant, and the first instant after it. */
  from: InstantSchema,
  to: InstantSchema,
  /** Whether the period is over as of the latest run. */
  complete: z.boolean(),
  /** Topics that were up at a run in the period. */
  waveCount: z.number().int().nonnegative(),
  /** Of them, those that formed in the period. */
  formedCount: z.number().int().nonnegative(),
  /** The tallest by peak, at most the limit asked for. */
  waves: z.array(ReportWaveSchema).max(REPORT_WAVES_MAX),
  /** The nearest period before with a wave up in it; null when none. */
  earlier: ReportPeriodSchema.nullable(),
  /** The nearest period after with a wave up in it, as of the latest run; null when none. */
  later: ReportPeriodSchema.nullable(),
  /**
   * The periods before this one with a wave up in them, nearest first, at
   * most `REPORT_RECENT`; `earlier` is the first of them.
   */
  recent: z.array(ReportPeriodSchema).max(REPORT_RECENT).default([]),
  /**
   * The periods with a wave up within `REPORT_ARCHIVE_SPAN` periods of this
   * one on either side, up to the latest run, this one included, newest
   * first, each with its lead (owner, 2026-12-21): the list of past
   * reports a reader picks from.
   */
  archive: z.array(ReportArchiveEntrySchema).max(REPORT_ARCHIVE).default([]),
  /** The guide to the period (ADR 0039); null when none was written or none passed. */
  guide: ReportGuideSchema.nullable().default(null),
  /**
   * The period's new launches (新品, owner 2026-12-21): first seen in the
   * period, ranked as `Edition.launches` (`launchShown`, `launchPerGroup`),
   * with their heat as of the latest run.
   */
  launches: z.array(LaunchSchema).max(30).default([]),
});
export type Report = z.infer<typeof ReportSchema>;

// --------------------------------------------------------------------- topic

export const SummaryTextSchema = z.object({
  lang: LanguageSchema,
  title: z.string().min(1),
  body: z.string().min(1),
});

export const SummaryLabelSchema = z.enum([
  "unverified",
  "source_text_not_read",
  // A name or figure in the summary is in none of its cited sources (#659);
  // the summary also carries "unverified".
  "facts_not_found",
]);

/**
 * The site's own words for the "unverified" label (ADR 0006, #47), one entry
 * per language. Code shows them next to the summary; they never go into the
 * model's text, and the model never writes them. In `note`, `{min}` stands
 * for the `factGateFirstHandSources` setting (`unverifiedWording` in
 * `@bd/core` fills it in). The text is design board 51's. Its second
 * sentence ("says only what was reported and by whom") does not hold yet:
 * the summarize prompt asks for neutral summaries but not ADR 0006's
 * reported-only form, and it forbids naming who reported. Nothing may show
 * this note until the prompt asks for both.
 */
export const UNVERIFIED_WORDING = {
  en: {
    label: "Unverified",
    note: "We could not confirm this with {min} first-hand sources. The wording below says only what was reported and by whom.",
  },
  zh: {
    label: "未经证实",
    note: "尚未经 {min} 个第一手来源证实。以下文字仅说明报道了什么、由谁报道。",
  },
  "zh-Hant": {
    label: "未經證實",
    note: "尚未經 {min} 個第一手來源證實。以下文字僅說明報導了什麼、由誰報導。",
  },
  ja: {
    label: "未確認",
    note: "{min} つの一次情報源による確認が取れていません。以下は、何が報じられ、誰が報じたかのみを記しています。",
  },
} as const satisfies Record<z.infer<typeof LanguageSchema>, { label: string; note: string }>;

/**
 * The five summary states are: published, published with the "unverified"
 * label, published with the "source text not read" label (both labels may
 * show together), withdrawn, and none.
 */
export const SummarySchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("published"),
    version: z.number().int().positive(),
    publishedAt: InstantSchema,
    labels: z.array(SummaryLabelSchema),
    texts: z.array(SummaryTextSchema).min(1),
    /** Echo ids the summary rests on; every one is in the topic's clippings. */
    evidenceEchoIds: z.array(IdSchema).min(1),
    /** The provider name from settings that wrote this version. */
    writer: z.string().min(1),
    /** Why this version was written. */
    reason: z.array(LocalizedTextSchema).min(1),
  }),
  z.object({
    status: z.literal("withdrawn"),
    withdrawnAt: InstantSchema,
    reason: z.array(LocalizedTextSchema).min(1),
  }),
  z.object({
    status: z.literal("none"),
    /**
     * pending: the next run writes it; no_writer: the site writes no summaries;
     * failed_checks: the last version was discarded.
     */
    reason: z.enum(["pending", "no_writer", "failed_checks"]),
    expectedAt: InstantSchema.nullable(),
  }),
]);
export type Summary = z.infer<typeof SummarySchema>;

export const HistoryPointSchema = z.object({
  slot: SlotSchema,
  at: InstantSchema,
  height: HeightSchema,
});

export const TopicPageSchema = z.object({
  id: IdSchema,
  ...TopicNameFields,
  state: WaveStateSchema,
  height: HeightSchema,
  change24h: Change24hSchema,
  /** Null when the topic is flat. */
  rank: z.number().int().positive().nullable(),
  sourceCount: z.number().int().positive(),
  echoCount: z.number().int().positive(),
  formedAt: InstantSchema,
  peak: z.object({ height: HeightSchema, at: InstantSchema }),
  wentFlatAt: InstantSchema.nullable(),
  /**
   * How early Breaker Delta saw it (#677, `leadTimes` of `@bd/core`), in
   * whole minutes from the topic's first echo. `toWave`: to forming.
   * `toMedia`: to the first echo from a `mediaGroups` group; null when none
   * has it, 0 when the media had it first.
   */
  leadTime: z.object({
    toWave: z.number().int().nonnegative(),
    toMedia: z.number().int().nonnegative().nullable(),
  }),
  /** The wave's image, chosen as for its ranking row (ADR 0031); null when none, hidden, or `newsImages` is off. */
  image: ImageSchema.nullable(),
  /** The topic as a radar event at the latest run (ADR 0038). */
  event: EventField,
  history: z.object({
    /** One point per run, oldest first. */
    points: z.array(HistoryPointSchema).min(1),
    annotations: z.array(
      z.object({
        at: InstantSchema,
        kind: z.enum([
          "formed",
          "summary",
          "correction",
          "withdrawn",
          "merged",
          "went_flat",
          "peak",
        ]),
      }),
    ),
  }),
  summary: SummarySchema,
  /** Earlier published versions, newest first. */
  earlierVersions: z.array(
    z.object({
      version: z.number().int().positive(),
      publishedAt: InstantSchema,
      reason: z.array(LocalizedTextSchema).min(1),
      corrections: z.number().int().nonnegative(),
    }),
  ),
  corrections: z.array(
    z.object({
      id: IdSchema,
      version: z.number().int().positive(),
      at: InstantSchema,
      texts: z.array(LocalizedTextSchema).min(1),
    }),
  ),
  /** Every echo of the topic, oldest first. */
  clippings: z.array(
    EchoItemSchema.extend({
      /** origin: the group where the story started; pickup: a later one. */
      role: z.enum(["origin", "pickup"]),
      /** Set when the echo came in through a merge. */
      mergedFrom: SlugSchema.nullable(),
    }),
  ),
  related: z.array(TopicRefSchema),
  mergedFrom: z.array(
    z.object({
      slug: SlugSchema,
      sourceHeadline: OriginalTextSchema,
      shortTitles: z.array(LocalizedTextSchema),
      mergedAt: InstantSchema,
      echoCount: z.number().int().positive(),
    }),
  ),
});
export type TopicPage = z.infer<typeof TopicPageSchema>;

/**
 * A topic imported from the program before 1.0 (ADR 0029): its old texts
 * and the sources that still answered, with no measurement. It has no
 * height, rank, source count, history or test: the current rules never
 * measured it as a wave, so the page says it was imported instead.
 */
export const ImportedTopicPageSchema = z.object({
  id: IdSchema,
  ...TopicNameFields,
  /** Where it came from; "pre-1.0" is the only one. */
  importedFrom: z.literal("pre-1.0"),
  /** When it first and last appeared in an old edition. */
  firstSeenAt: InstantSchema,
  lastSeenAt: InstantSchema,
  /** Each old edition it appeared in, oldest first. */
  appearances: z
    .array(z.object({ at: InstantSchema, version: z.number().int().positive() }))
    .min(1),
  /** Its latest old text. */
  summary: z.object({
    version: z.number().int().positive(),
    publishedAt: InstantSchema,
    texts: z.array(SummaryTextSchema).min(1),
    /** The clippings this text cites; empty when none of its old links still answered. */
    evidenceEchoIds: z.array(IdSchema),
  }),
  /** Earlier old texts, newest first. */
  earlierVersions: z.array(
    z.object({ version: z.number().int().positive(), publishedAt: InstantSchema }),
  ),
  /** The echoes its texts cite and its own, oldest first. */
  clippings: z.array(EchoItemSchema),
});
export type ImportedTopicPage = z.infer<typeof ImportedTopicPageSchema>;

/**
 * The archive of the program before 1.0 (ADR 0029, item 9): its old
 * editions by day, each with the imported topics that appeared in it.
 * Nothing in it is measured: no height, rank or count of sources.
 */
/** How many of a day's titles the archive's list of days carries. */
export const ARCHIVE_DAY_LEADS = 3;

export const ArchiveSchema = z.object({
  /**
   * Every day with an old edition, newest first, with its appearances and
   * the titles of its first few entries (`leads`, in the day's own order),
   * for the list of days.
   */
  days: z
    .array(
      z.object({
        day: DaySchema,
        appearances: z.number().int().positive(),
        leads: z.array(z.array(LocalizedTextSchema).min(1)).max(ARCHIVE_DAY_LEADS).default([]),
      }),
    )
    .min(1),
  /** The day shown. */
  day: DaySchema,
  /** That day's old editions, oldest first. */
  editions: z
    .array(
      z.object({
        slot: SlotSchema,
        at: InstantSchema,
        /** The imported topics in it, by their title in that edition. */
        entries: z
          .array(
            z.object({
              slug: SlugSchema,
              /** The topic's summary version this appearance is: 1 for its first. */
              version: z.number().int().positive(),
              headlines: z.array(LocalizedTextSchema).min(1),
              /** That appearance's old text, per language; none when it had no body. */
              summaries: z.array(LocalizedTextSchema).default([]),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});
export type Archive = z.infer<typeof ArchiveSchema>;

/**
 * A slug names a topic, names a topic imported from before 1.0 (ADR 0029),
 * or forwards permanently: to the topic it was merged into, or from an
 * imported topic's old slug to its own.
 */
export const TopicLookupSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("topic"), topic: TopicPageSchema }),
  z.object({ kind: z.literal("imported"), topic: ImportedTopicPageSchema }),
  z.object({ kind: z.literal("redirect"), to: SlugSchema }),
]);
export type TopicLookup = z.infer<typeof TopicLookupSchema>;

// ------------------------------------------------------------------- sources

export const SourceCategorySchema = z.enum([
  "lab_blog",
  "code_host",
  "forum",
  "model_hub",
  "papers",
  "launches",
  "government",
  "key_accounts",
  "press",
  "search",
  "reference",
  "charts",
]);
export type SourceCategory = z.infer<typeof SourceCategorySchema>;

export const SourceGroupSchema = z.object({
  id: IdSchema,
  name: z.string().min(1),
  description: z.array(LocalizedTextSchema).min(1),
  /** first_hand: where stories start; relaying: where they spread. */
  role: z.enum(["first_hand", "relaying"]),
  category: SourceCategorySchema,
  members: z.number().int().positive(),
  echoesToday: z.number().int().nonnegative(),
  echoes14d: z.number().int().nonnegative(),
  status: z.object({
    /** not_scanned: set up but not scanned yet (fresh install). */
    state: z.enum(["reporting", "late", "failing", "off", "not_scanned"]),
    since: InstantSchema,
    lastScanAt: InstantSchema.nullable(),
  }),
});
export type SourceGroup = z.infer<typeof SourceGroupSchema>;

export const SourceListSchema = z.object({
  lastSlot: SlotSchema.nullable(),
  reporting: z.number().int().nonnegative(),
  groups: z.array(SourceGroupSchema),
});
export type SourceList = z.infer<typeof SourceListSchema>;

export const SourceDetailSchema = z.object({
  group: SourceGroupSchema,
  memberNames: z.array(z.string().min(1)),
  /** The last scans, oldest first. */
  scans: z.array(z.object({ slot: SlotSchema, result: z.enum(["reported", "late", "missed"]) })),
  /** Today's echoes from this group, newest first. */
  recentEchoes: z.array(EchoItemSchema),
  /** Waves this group took part in this week, with its position among their sources (1 = first). */
  waves: z.array(
    TopicRefSchema.extend({
      position: z.number().int().positive(),
      joinedAt: InstantSchema,
    }),
  ),
});
export type SourceDetail = z.infer<typeof SourceDetailSchema>;

// -------------------------------------------------------------------- search

/** A matched range in one text field: [start, end) in UTF-16 code units. */
export const MatchSchema = z.object({
  field: z.enum(["headline", "summary", "title", "name", "description"]),
  lang: z.string().min(2).max(35),
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
});

export const SearchResultSchema = z.object({
  query: z.string(),
  counts: z.object({
    waves: z.number().int().nonnegative(),
    echoes: z.number().int().nonnegative(),
    sources: z.number().int().nonnegative(),
  }),
  /** Up waves first, tallest on top; flat ones follow. */
  waves: z.array(
    TopicRefSchema.extend({
      formedAt: InstantSchema,
      peakHeight: HeightSchema,
      wentFlatAt: InstantSchema.nullable(),
      sourceCount: z.number().int().positive(),
      echoCount: z.number().int().positive(),
      matches: z.array(MatchSchema).min(1),
    }),
  ),
  /** The last 14 days, newest first. */
  echoes: z.array(EchoItemSchema.extend({ matches: z.array(MatchSchema).min(1) })),
  sources: z.array(SourceGroupSchema.extend({ matches: z.array(MatchSchema).min(1) })),
});
export type SearchResult = z.infer<typeof SearchResultSchema>;

// ---------------------------------------------------------------- share card

export const ShareCardKeySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("topic"), slug: SlugSchema, lang: LanguageSchema }),
  z.object({
    kind: z.literal("site"),
    card: z.enum(["front", "about"]),
    lang: LanguageSchema,
  }),
]);
export type ShareCardKey = z.infer<typeof ShareCardKeySchema>;

const CardEditionSchema = z.object({ slot: SlotSchema, label: z.string(), day: DaySchema });
const CardTextSchema = z.union([LocalizedTextSchema, OriginalTextSchema]);
const CardHeadlineSchema = z.object({ headline: CardTextSchema, height: HeightSchema });

/** What a card needs. The same data draws the landscape and the tall card (ADR 0009). */
export const ShareCardDataSchema = z.discriminatedUnion("card", [
  z.object({
    card: z.literal("topic"),
    lang: LanguageSchema,
    edition: CardEditionSchema,
    slug: SlugSchema,
    rank: z.number().int().positive().nullable(),
    state: WaveStateSchema,
    /** The model headline in `lang`, or the source's own headline. Never a summary body. */
    headline: CardTextSchema,
    height: HeightSchema,
    sourceCount: z.number().int().positive(),
    echoCount: z.number().int().positive(),
  }),
  z.object({
    card: z.literal("front"),
    lang: LanguageSchema,
    edition: CardEditionSchema.nullable(),
    waveCount: z.number().int().nonnegative(),
    formedToday: z.number().int().nonnegative(),
    top: z.array(CardHeadlineSchema).max(3),
  }),
  z.object({ card: z.literal("about"), lang: LanguageSchema }),
]);
export type ShareCardData = z.infer<typeof ShareCardDataSchema>;

// ------------------------------------------------------------- query layer

/**
 * The public query layer. `@bd/fixtures` implements it from JSON; #57
 * implements it against the database. A null result means "not found".
 */
export interface ReadQueries {
  siteMeta(): Promise<SiteMeta>;
  /**
   * The latest edition when `slot` is omitted: null before the first run, and
   * null when the latest finished run is older than `editionDays` days
   * (calendar days in the site's time zone, as `editionList` counts them).
   * The setting's limit holds for a `slot` too: null for an older one.
   */
  edition(opts?: { slot?: string }): Promise<Edition | null>;
  /** The latest day when `day` is omitted; null for a day with no list. */
  editionList(opts?: { day?: string }): Promise<EditionList | null>;
  /** Waves formed, newest first: at most `limit` (default 100). */
  wavesFormed(opts?: { limit?: number }): Promise<WavesFormed>;
  topic(slug: string): Promise<TopicLookup | null>;
  sources(): Promise<SourceList>;
  source(groupId: string): Promise<SourceDetail | null>;
  search(query: string): Promise<SearchResult>;
  shareCard(key: ShareCardKey): Promise<ShareCardData | null>;
  /**
   * The archive before 1.0 (ADR 0029): the newest day when `day` is
   * omitted. Null when nothing was imported, or for a day with no old
   * edition.
   */
  archive(opts?: { day?: string }): Promise<Archive | null>;
  /**
   * A period's report: the period of the latest run when `period` is
   * omitted. Null before the first run, for a period that does not match
   * `kind` (a weekly report's day must be a Monday) or has not begun, and
   * for one with no wave up at any run. `limit` (default 10, at most
   * `REPORT_WAVES_MAX`) is the most waves it lists.
   */
  report(opts: { kind: ReportKind; period?: string; limit?: number }): Promise<Report | null>;
  /**
   * The waves' echoes of the last `days` days (default `COVERAGE_DAYS`, at
   * most `COVERAGE_DAYS_MAX`) up to the latest run, for the data page's
   * counts. Null before the first run.
   */
  coverage(opts?: { days?: number }): Promise<Coverage | null>;
}
