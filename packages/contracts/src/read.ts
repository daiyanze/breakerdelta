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

export const InstantSchema = z.iso.datetime({ offset: true });
export const DaySchema = z.iso.date();
export const SlotSchema = z.string().regex(/^\d{8}T\d{4}$/);
export const SlugSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const IdSchema = z.string().min(1);
export const HeightSchema = z.number().nonnegative();
export const Change24hSchema = z.number().nullable();

export const LocalizedTextSchema = z.object({
  lang: LanguageSchema,
  text: z.string().min(1),
});
export type LocalizedText = z.infer<typeof LocalizedTextSchema>;

export const OriginalTextSchema = z.object({
  lang: z.string().min(2).max(35),
  text: z.string().min(1),
});
export type OriginalText = z.infer<typeof OriginalTextSchema>;

export const WaveStateSchema = z.enum(["up", "flat"]);

export const EventFactsSchema = z.object({
  state: EventStateSchema,
  early: z.number().min(0).max(100),
  heat: z.number().nonnegative(),
  leadHours: z.number().nullable(),
  toWaveHours: z.number().nonnegative().nullable(),
  rising: z.boolean(),
});
export type EventFacts = z.infer<typeof EventFactsSchema>;
const EventField = EventFactsSchema.nullable().default(null);
export const SeaStateSchema = z.enum(["flat", "calm", "moderate", "choppy"]);

const TopicNameFields = {
  slug: SlugSchema,
  headlines: z.array(LocalizedTextSchema),
  shortTitles: z.array(LocalizedTextSchema),
  sourceHeadline: OriginalTextSchema,
};

export const TopicRefSchema = z.object({
  ...TopicNameFields,
  state: WaveStateSchema,
  height: HeightSchema,
  change24h: Change24hSchema,
});
export type TopicRef = z.infer<typeof TopicRefSchema>;

export const ImageSchema = z.object({
  url: z.url({ protocol: /^https$/ }),
  host: z.string().min(1),
  echoId: IdSchema,
  echoUrl: z.url({ protocol: /^https?$/ }),
  width: z.number().int().positive().nullable(),
  height: z.number().int().positive().nullable(),
});
export type Image = z.infer<typeof ImageSchema>;

export const EchoWaveSchema = z.object({
  slug: SlugSchema,
  shortTitles: z.array(LocalizedTextSchema),
  height: HeightSchema,
});

export const EchoItemSchema = z.object({
  id: IdSchema,
  groupId: IdSchema,
  groupName: z.string().min(1),
  url: z.url(),
  title: OriginalTextSchema,
  firstSeenAt: InstantSchema,
  wave: EchoWaveSchema.nullable(),
  image: ImageSchema.nullable(),
});
export type EchoItem = z.infer<typeof EchoItemSchema>;

export const SiteMetaSchema = z.object({
  siteName: z.string().min(1),
  languages: z.array(LanguageSchema).min(1),
  defaultLanguage: LanguageSchema,
  timeZone: z.string().min(1),
  lastRunAt: InstantSchema.nullable(),
  lastSlot: SlotSchema.nullable(),
  nextRunAt: InstantSchema,
  runIntervalMinutes: z.number().int().min(15),
  unsubscribedDeleteDays: z.number().int().min(1),
  pendingDeleteHours: z.number().int().min(1),
  privacyChangedAt: InstantSchema.nullable(),
  mailBouncesToStop: z.number().int().min(1),
  tideMinWaves: z.number().int().min(1),
  indexShown: z.number().int().min(1).max(100),
  indexFillRows: z.number().int().min(0).max(100),
  siteCacheSeconds: z.number().int().min(0).max(60),
  siteSharedCacheSeconds: z.number().int().min(0).max(86400),
  apiRateLimit: z.number().int().min(1),
  newsImages: z.boolean(),
  summariesEnabled: z.boolean(),
  mail: z.object({ enabled: z.boolean() }),
  sisterBeats: z.array(SisterBeatSchema).max(8),
  beatsDirectory: BeatsDirectorySchema,
  docsUrl: DocsUrlSchema,
  sourceRepository: SourceRepositorySchema,
  socialX: SocialLinkSchema,
  privacyEmail: ContactEmailSchema,
  correctionsEmail: ContactEmailSchema,
  canonicalOrigin: CanonicalOriginSchema,
  analytics: z.object({
    googleAnalytics: z.string().min(1).nullable(),
    umami: z.string().min(1).nullable(),
    plausible: z.string().min(1).nullable(),
  }),
  counterScripts: z.object({ umami: z.string().url(), plausible: z.string().url() }),
});
export type SiteMeta = z.infer<typeof SiteMetaSchema>;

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
  trend: z.array(HeightSchema).min(1),
  image: ImageSchema.nullable(),
  event: EventField,
  category: CategoryKeySchema.nullable().default(null),
  summaries: z.array(LocalizedTextSchema).default([]),
});
export type RankRow = z.infer<typeof RankRowSchema>;

export const TideEntrySchema = z.object({
  slug: SlugSchema,
  formedAt: InstantSchema,
  height: HeightSchema,
});

export const EarlySignalSchema = z.object({
  id: IdSchema,
  sourceHeadline: OriginalTextSchema,
  url: z.url({ protocol: /^https?$/ }),
  groupName: z.string().min(1),
  firstSeenAt: InstantSchema,
  sourceCount: z.number().int().positive(),
  echoCount: z.number().int().positive(),
  score: z.number().int().min(0).max(100),
  event: EventField,
});
export type EarlySignal = z.infer<typeof EarlySignalSchema>;

export const LaunchSchema = z.object({
  id: IdSchema,
  sourceHeadline: OriginalTextSchema,
  url: z.url({ protocol: /^https?$/ }),
  groupName: z.string().min(1),
  firstSeenAt: InstantSchema,
  heat: z.number().nonnegative().nullable(),
  launchSources: z.number().int().positive(),
  waveSlug: z.string().min(1).nullable(),
  notes: z.array(LocalizedTextSchema).default([]),
});
export type Launch = z.infer<typeof LaunchSchema>;

export const EditionSchema = z.object({
  slot: SlotSchema,
  startsAt: InstantSchema,
  label: z.string().regex(/^\d{2}:\d{2}$/),
  issue: z.number().int().positive().nullable().default(null),
  seaState: SeaStateSchema,
  waveCount: z.number().int().nonnegative(),
  formedToday: z.number().int().nonnegative(),
  ranking: z.array(RankRowSchema),
  tideTable: z.array(TideEntrySchema),
  early: z.array(EarlySignalSchema).max(20).default([]),
  launches: z.array(LaunchSchema).max(30).default([]),
});
export type Edition = z.infer<typeof EditionSchema>;

export const EditionSlotSchema = z.object({
  slot: SlotSchema,
  startsAt: InstantSchema,
  label: z.string().regex(/^\d{2}:\d{2}$/),
  status: z.enum(["printed", "missed", "upcoming"]),
  waveCount: z.number().int().nonnegative(),
  top: z.array(z.object({ height: HeightSchema, formedToday: z.boolean() })).max(3),
});

export const EditionListSchema = z.object({
  day: DaySchema,
  days: z
    .array(z.object({ day: DaySchema, exists: z.boolean() }))
    .min(1)
    .max(EDITION_DAYS_MAX),
  slots: z.array(EditionSlotSchema),
});
export type EditionList = z.infer<typeof EditionListSchema>;

export const COVERAGE_DAYS = 31;
export const COVERAGE_DAYS_MAX = 62;
export const COVERAGE_ECHOES_MAX = 6000;

export const CoverageEchoSchema = z.object({
  slug: SlugSchema,
  groupId: IdSchema,
  firstSeenAt: InstantSchema,
  companies: z.array(z.string().min(1)).default([]),
});

export const CoverageCompanySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  zh: z.string().min(1).optional(),
  zhHant: z.string().min(1).optional(),
});

export const CoverageSchema = z.object({
  from: DaySchema,
  to: DaySchema,
  echoes: z.array(CoverageEchoSchema).max(COVERAGE_ECHOES_MAX),
  truncated: z.boolean(),
  companies: z.array(CoverageCompanySchema).default([]),
});
export type Coverage = z.infer<typeof CoverageSchema>;

export const FormedWaveSchema = z.object({
  id: IdSchema,
  at: InstantSchema,
  topic: TopicRefSchema,
  detail: z.array(LocalizedTextSchema).min(1),
});
export type FormedWave = z.infer<typeof FormedWaveSchema>;

export const WavesFormedSchema = z.object({
  waves: z.array(FormedWaveSchema),
});
export type WavesFormed = z.infer<typeof WavesFormedSchema>;

export const ReportKindSchema = z.enum(["daily", "weekly", "monthly"]);
export type ReportKind = z.infer<typeof ReportKindSchema>;

export const ReportPeriodSchema = z.union([DaySchema, z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)]);

export const REPORT_WAVES_MAX = 50;

export const REPORT_SUMMARIES = 20;

export const REPORT_RECENT = 6;

export const REPORT_ARCHIVE_SPAN = { daily: 31, weekly: 13, monthly: 6 } as const;

export const REPORT_ARCHIVE = 2 * REPORT_ARCHIVE_SPAN.daily + 1;

export const ReportArchiveEntrySchema = z.object({
  period: ReportPeriodSchema,
  lead: z.object(TopicNameFields).nullable(),
  waveCount: z.number().int().nonnegative().default(0),
  peak: HeightSchema.nullable().default(null),
});
export type ReportArchiveEntry = z.infer<typeof ReportArchiveEntrySchema>;

export const ReportWaveSchema = z.object({
  ...TopicNameFields,
  peak: HeightSchema,
  peakAt: InstantSchema,
  formed: z.boolean(),
  category: CategoryKeySchema.nullable(),
  sourceCount: z.number().int().nonnegative().default(0),
  echoCount: z.number().int().nonnegative().default(0),
  summaries: z.array(LocalizedTextSchema).default([]),
  image: ImageSchema.nullable().default(null),
});
export type ReportWave = z.infer<typeof ReportWaveSchema>;

export const ReportGuideParagraphSchema = z.object({
  text: z.string().min(1),
  waves: z.array(SlugSchema),
});

export const ReportGuideSchema = z.object({
  texts: z.array(
    z.object({
      lang: LanguageSchema,
      title: z.string().min(1),
      paragraphs: z.array(ReportGuideParagraphSchema).min(1),
    }),
  ),
  at: InstantSchema,
  final: z.boolean(),
});
export type ReportGuide = z.infer<typeof ReportGuideSchema>;

export const ReportSchema = z.object({
  kind: ReportKindSchema,
  period: ReportPeriodSchema,
  from: InstantSchema,
  to: InstantSchema,
  complete: z.boolean(),
  waveCount: z.number().int().nonnegative(),
  formedCount: z.number().int().nonnegative(),
  waves: z.array(ReportWaveSchema).max(REPORT_WAVES_MAX),
  earlier: ReportPeriodSchema.nullable(),
  later: ReportPeriodSchema.nullable(),
  recent: z.array(ReportPeriodSchema).max(REPORT_RECENT).default([]),
  archive: z.array(ReportArchiveEntrySchema).max(REPORT_ARCHIVE).default([]),
  guide: ReportGuideSchema.nullable().default(null),
  launches: z.array(LaunchSchema).max(30).default([]),
});
export type Report = z.infer<typeof ReportSchema>;

export const SummaryTextSchema = z.object({
  lang: LanguageSchema,
  title: z.string().min(1),
  body: z.string().min(1),
});

export const SummaryLabelSchema = z.enum(["unverified", "source_text_not_read", "facts_not_found"]);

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

export const SummarySchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("published"),
    version: z.number().int().positive(),
    publishedAt: InstantSchema,
    labels: z.array(SummaryLabelSchema),
    texts: z.array(SummaryTextSchema).min(1),
    evidenceEchoIds: z.array(IdSchema).min(1),
    writer: z.string().min(1),
    reason: z.array(LocalizedTextSchema).min(1),
  }),
  z.object({
    status: z.literal("withdrawn"),
    withdrawnAt: InstantSchema,
    reason: z.array(LocalizedTextSchema).min(1),
  }),
  z.object({
    status: z.literal("none"),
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
  rank: z.number().int().positive().nullable(),
  sourceCount: z.number().int().positive(),
  echoCount: z.number().int().positive(),
  formedAt: InstantSchema,
  peak: z.object({ height: HeightSchema, at: InstantSchema }),
  wentFlatAt: InstantSchema.nullable(),
  leadTime: z.object({
    toWave: z.number().int().nonnegative(),
    toMedia: z.number().int().nonnegative().nullable(),
  }),
  image: ImageSchema.nullable(),
  event: EventField,
  history: z.object({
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
  clippings: z.array(
    EchoItemSchema.extend({
      role: z.enum(["origin", "pickup"]),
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

export const ImportedTopicPageSchema = z.object({
  id: IdSchema,
  ...TopicNameFields,
  importedFrom: z.literal("pre-1.0"),
  firstSeenAt: InstantSchema,
  lastSeenAt: InstantSchema,
  appearances: z
    .array(z.object({ at: InstantSchema, version: z.number().int().positive() }))
    .min(1),
  summary: z.object({
    version: z.number().int().positive(),
    publishedAt: InstantSchema,
    texts: z.array(SummaryTextSchema).min(1),
    evidenceEchoIds: z.array(IdSchema),
  }),
  earlierVersions: z.array(
    z.object({ version: z.number().int().positive(), publishedAt: InstantSchema }),
  ),
  clippings: z.array(EchoItemSchema),
});
export type ImportedTopicPage = z.infer<typeof ImportedTopicPageSchema>;

export const ARCHIVE_DAY_LEADS = 3;

export const ArchiveSchema = z.object({
  days: z
    .array(
      z.object({
        day: DaySchema,
        appearances: z.number().int().positive(),
        leads: z.array(z.array(LocalizedTextSchema).min(1)).max(ARCHIVE_DAY_LEADS).default([]),
      }),
    )
    .min(1),
  day: DaySchema,
  editions: z
    .array(
      z.object({
        slot: SlotSchema,
        at: InstantSchema,
        entries: z
          .array(
            z.object({
              slug: SlugSchema,
              version: z.number().int().positive(),
              headlines: z.array(LocalizedTextSchema).min(1),
              summaries: z.array(LocalizedTextSchema).default([]),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});
export type Archive = z.infer<typeof ArchiveSchema>;

export const TopicLookupSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("topic"), topic: TopicPageSchema }),
  z.object({ kind: z.literal("imported"), topic: ImportedTopicPageSchema }),
  z.object({ kind: z.literal("redirect"), to: SlugSchema }),
]);
export type TopicLookup = z.infer<typeof TopicLookupSchema>;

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
  role: z.enum(["first_hand", "relaying"]),
  category: SourceCategorySchema,
  members: z.number().int().positive(),
  echoesToday: z.number().int().nonnegative(),
  echoes14d: z.number().int().nonnegative(),
  status: z.object({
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
  scans: z.array(z.object({ slot: SlotSchema, result: z.enum(["reported", "late", "missed"]) })),
  recentEchoes: z.array(EchoItemSchema),
  waves: z.array(
    TopicRefSchema.extend({
      position: z.number().int().positive(),
      joinedAt: InstantSchema,
    }),
  ),
});
export type SourceDetail = z.infer<typeof SourceDetailSchema>;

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
  echoes: z.array(EchoItemSchema.extend({ matches: z.array(MatchSchema).min(1) })),
  sources: z.array(SourceGroupSchema.extend({ matches: z.array(MatchSchema).min(1) })),
});
export type SearchResult = z.infer<typeof SearchResultSchema>;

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

export const ShareCardDataSchema = z.discriminatedUnion("card", [
  z.object({
    card: z.literal("topic"),
    lang: LanguageSchema,
    edition: CardEditionSchema,
    slug: SlugSchema,
    rank: z.number().int().positive().nullable(),
    state: WaveStateSchema,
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

export interface ReadQueries {
  siteMeta(): Promise<SiteMeta>;
  edition(opts?: { slot?: string }): Promise<Edition | null>;
  editionList(opts?: { day?: string }): Promise<EditionList | null>;
  wavesFormed(opts?: { limit?: number }): Promise<WavesFormed>;
  topic(slug: string): Promise<TopicLookup | null>;
  sources(): Promise<SourceList>;
  source(groupId: string): Promise<SourceDetail | null>;
  search(query: string): Promise<SearchResult>;
  shareCard(key: ShareCardKey): Promise<ShareCardData | null>;
  archive(opts?: { day?: string }): Promise<Archive | null>;
  report(opts: { kind: ReportKind; period?: string; limit?: number }): Promise<Report | null>;
  coverage(opts?: { days?: number }): Promise<Coverage | null>;
}
