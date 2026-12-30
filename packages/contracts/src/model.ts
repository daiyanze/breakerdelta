import { z } from "zod";
import { COMPANIES_MAX, CompanySchema, DEFAULT_COMPANIES } from "./companies.ts";
import { EDITION_DAYS_MAX, LanguageSchema, ModelLanguageSchema } from "./shared.ts";

export const WORKERS_AI_BINDING_URL = "workers-ai://binding";

const httpsOrLocal = (value: string): boolean => {
  const url = URL.parse(value);
  if (url === null || url.username !== "" || url.password !== "") return false;
  if (url.protocol === "https:") return true;
  return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
};

const beatText = (max: number) =>
  z
    .array(z.object({ lang: LanguageSchema, text: z.string().trim().min(1).max(max) }))
    .min(1)
    .refine(
      (texts) => new Set(texts.map((t) => t.lang)).size === texts.length,
      "each language once",
    );

export const SisterBeatSchema = z.strictObject({
  origin: z
    .string()
    .max(200)
    .refine(httpsOrLocal, "https, or http on localhost, with no user or password")
    .refine(
      (v) => URL.parse(v)?.origin === v,
      "an origin as the browser writes it: lower case, punycode, no path, query or trailing slash",
    ),
  name: beatText(40),
  line: beatText(120),
});
export type SisterBeat = z.infer<typeof SisterBeatSchema>;

export const UMAMI_CLOUD_SCRIPT = "https://cloud.umami.is/script.js";
export const PLAUSIBLE_CLOUD_SCRIPT = "https://plausible.io/js/script.js";

export const CounterScriptSchema = z.union([
  z.literal(""),
  z.string().max(300).refine(httpsOrLocal, "https, or http on localhost, with no user or password"),
]);

export const BeatsDirectorySchema = z.union([
  z.literal(""),
  z.string().max(200).refine(httpsOrLocal, "https, or http on localhost, with no user or password"),
]);

export const DocsUrlSchema = z.union([
  z.literal(""),
  z.string().max(200).refine(httpsOrLocal, "https, or http on localhost, with no user or password"),
]);

export const SocialLinkSchema = z.union([
  z.literal(""),
  z.string().max(200).refine(httpsOrLocal, "https, or http on localhost, with no user or password"),
]);

export const UPSTREAM_REPOSITORY = "https://github.com/daiyanze/breakerdelta";

export const SourceRepositorySchema = z.union([
  z.literal(""),
  z.string().max(200).refine(httpsOrLocal, "https, or http on localhost, with no user or password"),
]);
export const ContactEmailSchema = z.union([z.literal(""), z.string().trim().email().max(254)]);

export const CanonicalOriginSchema = z.union([
  z.literal(""),
  z
    .string()
    .max(200)
    .refine((v) => {
      const url = URL.parse(v);
      return url !== null && (url.protocol === "https:" || url.protocol === "http:");
    }, "http or https")
    .refine(
      (v) => URL.parse(v)?.origin === v,
      "an origin as the browser writes it: no path, user, password, query, fragment or trailing slash",
    ),
]);

export const ProviderSchema = z.object({
  name: z.string().min(1),
  baseUrl: z.string().url(),
  apiKeyRef: z.string().min(1).optional(),
  model: z.string().min(1),
  thinking: z.literal("off").optional(),
  price: z
    .object({ input: z.number().min(0).max(1000), output: z.number().min(0).max(1000) })
    .optional(),
});
export type Provider = z.infer<typeof ProviderSchema>;

const WORKERS_AI_GPT_OSS: Provider = {
  name: "workers-ai",
  baseUrl: WORKERS_AI_BINDING_URL,
  model: "@cf/openai/gpt-oss-120b",
  price: { input: 0.35, output: 0.75 },
};
const DEEPSEEK_FLASH: Provider = {
  name: "deepseek",
  baseUrl: "https://api.deepseek.com",
  apiKeyRef: "DEEPSEEK_API_KEY",
  model: "deepseek-flash",
  thinking: "off",
  price: { input: 0.3, output: 1.2 },
};

const GROQ_GPT_OSS: Provider = {
  name: "groq",
  baseUrl: "https://api.groq.com/openai/v1",
  apiKeyRef: "GROQ_API_KEY",
  model: "openai/gpt-oss-120b",
};
const GEMINI_FLASH_LITE: Provider = {
  name: "gemini",
  baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
  apiKeyRef: "GEMINI_API_KEY",
  model: "gemini-flash-lite-latest",
};

export const DEFAULT_ASSIGN_PROVIDERS: readonly Provider[] = [
  WORKERS_AI_GPT_OSS,
  GROQ_GPT_OSS,
  DEEPSEEK_FLASH,
];
export const DEFAULT_SUMMARIZE_PROVIDERS: readonly Provider[] = [
  GEMINI_FLASH_LITE,
  DEEPSEEK_FLASH,
  GROQ_GPT_OSS,
];

const ClockTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const TimeZoneSchema = z.string().refine(
  (tz) => {
    if (tz !== "UTC" && !/^[A-Z][A-Za-z_]*(\/[A-Z][A-Za-z0-9_+-]*)+$/.test(tz)) return false;
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  },
  { message: "not an IANA time zone name" },
);

export const EchoScopeSchema = z.enum(["pass", "block", "unknown"]);
export type EchoScope = z.infer<typeof EchoScopeSchema>;

export const CategoryKeySchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(40);

export const ContentTypeSchema = z.enum([
  "model_release",
  "product_launch",
  "tool_or_prompt",
  "research_paper",
  "industry_event",
  "opinion_analysis",
  "tutorial_explainer",
]);
export type ContentType = z.infer<typeof ContentTypeSchema>;

export const ATTENTION_AXES = [
  "significance",
  "novelty",
  "credibility",
  "resonance",
  "actionability",
] as const;
export type AttentionAxis = (typeof ATTENTION_AXES)[number];

const AxisWeightsSchema = z
  .object({
    significance: z.number().int().min(0).max(10),
    novelty: z.number().int().min(0).max(10),
    credibility: z.number().int().min(0).max(10),
    resonance: z.number().int().min(0).max(10),
    actionability: z.number().int().min(0).max(10),
  })
  .strict()
  .refine(
    (w) => ATTENTION_AXES.reduce((sum, a) => sum + w[a], 0) === 10,
    "a row's weights must sum to 10",
  );

const w = (
  significance: number,
  novelty: number,
  credibility: number,
  resonance: number,
  actionability: number,
) => ({ significance, novelty, credibility, resonance, actionability });

const DEFAULT_ATTENTION_WEIGHTS = {
  model_release: w(3, 2, 2, 2, 1),
  product_launch: w(2, 2, 1, 2, 3),
  tool_or_prompt: w(1, 2, 1, 2, 4),
  research_paper: w(5, 3, 1, 0, 1),
  industry_event: w(3, 1, 2, 4, 0),
  opinion_analysis: w(1, 3, 1, 4, 1),
  tutorial_explainer: w(1, 1, 1, 3, 4),
};

export const GroupRoleSchema = z.enum(["editorial", "relay", "signal"]);
export type GroupRole = z.infer<typeof GroupRoleSchema>;

export const GroupTierSchema = z.enum(["source", "diffusion", "mainstream"]);
export type GroupTier = z.infer<typeof GroupTierSchema>;

export const GroupKindSchema = z.enum(["official", "community", "hub", "social", "media"]);
export type GroupKind = z.infer<typeof GroupKindSchema>;

export const GroupLabelsSchema = z
  .object({ tier: GroupTierSchema, kind: GroupKindSchema, role: GroupRoleSchema })
  .strict();
export type GroupLabels = z.infer<typeof GroupLabelsSchema>;

export const SettingsSchema = z.object({
  runIntervalMinutes: z.number().int().min(15).default(60),
  waveRankOrder: z.enum(["rise", "heat"]).default("rise"),
  riseHours: z.number().int().min(1).max(168).default(24),
  radarParams: z.record(z.string().min(1), z.unknown()).default({}),
  waveThreshold: z.number().int().min(2).default(3),
  halfLifeHours: z.number().positive().default(24),
  heatNormalisation: z.enum(["none", "group"]).default("group"),
  heatReferencePercentile: z.number().int().min(50).max(100).default(90),
  roleWeights: z
    .object({
      editorial: z.number().min(0).max(1),
      relay: z.number().min(0).max(1),
      signal: z.number().min(0).max(1),
    })
    .strict()
    .default({ editorial: 1, relay: 0.6, signal: 0.3 }),
  calmAfterDays: z.number().int().positive().default(4),
  risingPercent24h: z.number().positive().default(50),
  momentumHours: z.number().int().min(1).max(72).default(6),
  risingNewParticipants: z.number().int().min(1).max(20).default(2),
  rewriteAfterNewEchoes: z.number().int().positive().default(5),
  summariesPerRun: z.number().int().min(0).default(3),
  tideMinWaves: z.number().int().min(1).default(2),
  apiRateLimit: z.number().int().min(1).default(60),
  subscribeLimitPerHour: z.number().int().min(1).max(1000).default(10),
  subscribeMinFillSeconds: z.number().int().min(0).max(60).default(2),
  editionDays: z.number().int().min(1).max(EDITION_DAYS_MAX).default(7),
  siteCacheSeconds: z.number().int().min(0).max(60).default(60),
  siteSharedCacheSeconds: z.number().int().min(0).max(86400).default(3600),
  siteName: z.string().trim().min(1).max(60).default("Breaker Delta"),
  trendHours: z.number().int().min(1).max(168).default(24),
  relatedWaves: z.number().int().min(0).max(20).default(3),
  indexShown: z.number().int().min(1).max(100).default(10),
  indexFillRows: z.number().int().min(0).max(100).default(30),
  newsImages: z.boolean().default(false),
  newsImagesOffGroups: z.array(z.string().min(1)).max(200).default([]),
  newsImageChecksPerRun: z.number().int().min(0).max(500).default(50),
  recentScans: z.number().int().min(1).max(500).default(48),
  failingAfterMissed: z.number().int().min(1).max(100).default(3),
  languages: z.array(LanguageSchema).min(1).default(["en", "zh", "ja"]),
  keywordsInclude: z.array(z.string()).default([]),
  keywordsExclude: z.array(z.string()).default([]),
  topicCategories: z
    .array(CategoryKeySchema)
    .max(20)
    .refine((l) => new Set(l).size === l.length, "a category is listed twice")
    .default([
      "models",
      "agents",
      "developer-tools",
      "open-source",
      "research",
      "infrastructure-chips",
      "security",
      "policy-business",
    ]),
  groupRoles: z.record(z.string().min(1), GroupRoleSchema).default({
    wikipedia: "signal",
    mastodon: "signal",
    stackexchange: "signal",
    app_store: "signal",
    tech_blogs: "signal",
    google_news: "relay",
  }),
  staleHours: z.number().int().min(0).max(720).default(48),
  attentionThreshold: z.number().int().min(0).max(100).default(55),
  attentionBand: z.number().int().min(0).max(50).default(12),
  attentionWeights: z
    .object({
      model_release: AxisWeightsSchema,
      product_launch: AxisWeightsSchema,
      tool_or_prompt: AxisWeightsSchema,
      research_paper: AxisWeightsSchema,
      industry_event: AxisWeightsSchema,
      opinion_analysis: AxisWeightsSchema,
      tutorial_explainer: AxisWeightsSchema,
    })
    .strict()
    .default(DEFAULT_ATTENTION_WEIGHTS),
  attentionPerRun: z.number().int().min(1).max(200).default(20),
  attentionEchoes: z.number().int().min(1).max(50).default(12),
  belongMode: z.enum(["off", "record", "apply"]).default("record"),
  belongPerRun: z.number().int().min(1).max(200).default(6),
  belongEchoes: z.number().int().min(1).max(50).default(20),
  belongKnown: z.number().int().min(0).max(20).default(6),
  belongWaitRuns: z.number().int().min(0).max(48).default(3),
  mediaGroups: z.array(z.string().min(1)).default(["tech_media", "google_news"]),
  companies: z
    .array(CompanySchema)
    .max(COMPANIES_MAX)
    .refine((list) => new Set(list.map((c) => c.id)).size === list.length, {
      message: "two companies have the same id",
    })
    .default(DEFAULT_COMPANIES),
  earlyShown: z.number().int().min(0).max(20).default(5),
  launchGroups: z
    .array(z.string().min(1))
    .default([
      "producthunt",
      "hackernews",
      "github",
      "hf_spaces",
      "huggingface",
      "openrouter",
      "gh_releases",
      "makers",
    ]),
  launchHours: z.number().int().min(1).max(336).default(48),
  launchShown: z.number().int().min(0).max(30).default(12),
  launchPerGroup: z.number().int().min(1).max(30).default(3),
  assignProviders: z
    .array(ProviderSchema)
    .default(() => DEFAULT_ASSIGN_PROVIDERS.map((p) => ProviderSchema.parse(p))),
  summarizeProviders: z
    .array(ProviderSchema)
    .default(() => DEFAULT_SUMMARIZE_PROVIDERS.map((p) => ProviderSchema.parse(p))),
  modelTimeoutSeconds: z.number().int().min(10).max(300).default(60),
  modelSpacingSeconds: z.number().int().min(0).max(120).default(5),
  modelWaitSeconds: z.number().int().min(0).max(600).default(65),
  modelWaitBudgetSeconds: z.number().int().min(0).max(1200).default(300),
  modelBudgetPerMonth: z.number().min(0).max(10000).default(10),
  feedLimit: z.number().int().positive().default(100),
  timeZone: TimeZoneSchema.default("Asia/Tokyo"),
  mailSendTime: ClockTimeSchema.default("08:00"),
  mailDelivery: z.enum(["off", "smtp", "cloudflare"]).default("off"),
  mailFromAddress: z.union([z.literal(""), z.string().trim().email().max(254)]).default(""),
  mailFromName: z.string().trim().max(60).default(""),
  mailBatchSize: z.number().int().min(1).max(500).default(50),
  mailMaxAttempts: z.number().int().min(1).max(10).default(3),
  mailSendingLeaseMinutes: z.number().int().min(1).max(120).default(15),
  mailBouncesToStop: z.number().int().min(1).max(10).default(3),
  pendingDeleteHours: z.number().int().min(1).max(720).default(48),
  unsubscribedDeleteDays: z.number().int().min(1).max(365).default(30),
  mailWeeklyDay: z.number().int().min(0).max(6).default(1),
  weeklyMailWaves: z.number().int().min(1).max(20).default(7),
  alertMailsPerDay: z.number().int().min(1).max(24).default(3),
  mailReplyTo: z.union([z.literal(""), z.string().trim().email().max(254)]).default(""),
  mailAddLimit: z.number().int().min(1).max(1000).default(200),
  stepMaxAttempts: z.number().int().min(1).max(10).default(3),
  runLeaseMinutes: z.number().int().min(1).default(30),
  fetchTimeoutSeconds: z.number().int().min(1).max(120).default(20),
  fetchRetries: z.number().int().min(0).max(5).default(2),
  fetchPerHost: z.number().int().min(1).max(32).default(2),
  fetchConcurrency: z.number().int().min(1).max(32).default(6),
  fetchMaxKilobytes: z.number().int().min(64).max(32768).default(4096),
  fetchRetryDelaySeconds: z.number().min(0).max(60).default(2),
  assignBatchSize: z.number().int().min(1).max(100).default(20),
  assignShortlistSize: z.number().int().min(0).max(200).default(30),
  assignTopicTitles: z.number().int().min(0).max(10).default(2),
  assignNameMinWords: z.number().int().min(0).max(10).default(3),
  assignLopsidedMin: z.number().int().min(0).max(100).default(5),
  assignActivityDays: z.number().int().min(1).default(7),
  assignMaxAgeHours: z.number().int().min(1).max(8760).default(72),
  assignStopAfterFailures: z.number().int().min(1).max(1000).default(3),
  echoRetentionDays: z.number().int().min(1).default(30),
  rawRetentionDays: z.number().int().min(1).default(30),
  runLogRetentionDays: z.number().int().min(1).default(90),
  deskDeleteTopicsMax: z.number().int().min(1).max(5000).default(500),
  deskSlotRetriesPerHour: z.number().int().min(1).max(20).default(3),
  reportWindowDays: z.number().int().min(1).max(90).default(7),
  alertMissedRuns: z.number().int().min(1).max(48).default(2),
  enrichPagesPerTopic: z.number().int().min(0).max(10).default(3),
  enrichPagesPerRun: z.number().int().min(0).max(100).default(9),
  firstSummaryWaitHours: z.number().int().min(0).max(48).default(3),
  enrichPageMaxChars: z.number().int().min(200).max(20000).default(4000),
  enrichPageMaxKB: z.number().int().min(16).max(10240).default(1024),
  factGateFirstHandSources: z.number().int().min(1).max(10).default(2),
  deskSignInTries: z.number().int().min(1).max(100).default(5),
  deskSignInPauseMinutes: z.number().int().min(1).max(1440).default(15),
  deskSessionHours: z.number().int().min(1).max(720).default(12),
  umamiEnabled: z.boolean().default(false),
  umamiWebsiteId: z.union([z.literal(""), z.string().uuid()]).default(""),
  umamiScriptUrl: CounterScriptSchema.default(""),
  plausibleEnabled: z.boolean().default(false),
  plausibleDomain: z
    .union([
      z.literal(""),
      z
        .string()
        .max(253)
        .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/),
    ])
    .default(""),
  plausibleScriptUrl: CounterScriptSchema.default(""),
  googleAnalyticsEnabled: z.boolean().default(false),
  googleAnalyticsId: z.union([z.literal(""), z.string().regex(/^G-[A-Z0-9]{4,20}$/)]).default(""),
  sisterBeats: z
    .array(SisterBeatSchema)
    .max(8)
    .refine(
      (beats) => new Set(beats.map((b) => b.origin)).size === beats.length,
      "each origin once",
    )
    .default([]),
  beatsDirectory: BeatsDirectorySchema.default(""),
  docsUrl: DocsUrlSchema.default(""),
  sourceRepository: SourceRepositorySchema.default(UPSTREAM_REPOSITORY),
  guideHours: z
    .object({
      daily: z.number().int().min(0).max(720),
      weekly: z.number().int().min(0).max(720),
      monthly: z.number().int().min(0).max(720),
    })
    .strict()
    .default({ daily: 6, weekly: 24, monthly: 24 }),
  guidesPerRun: z.number().int().min(0).max(12).default(2),
  guideWaves: z.number().int().min(3).max(20).default(12),
  categorizePerRun: z.number().int().min(0).max(60).default(30),
  launchNotesPerRun: z.number().int().min(0).max(30).default(12),
  socialX: SocialLinkSchema.default(""),
  privacyEmail: ContactEmailSchema.default(""),
  correctionsEmail: ContactEmailSchema.default(""),
  canonicalOrigin: CanonicalOriginSchema.default(""),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const EchoInputSchema = z.object({
  url: z.string().url(),
  groupId: z.string().min(1),
  title: z.string().min(1).max(500),
  summary: z.string().max(2000).optional(),
  heat: z.number().min(0).default(0),
  publishedAt: z.string().datetime().optional(),
});
export type EchoInput = z.infer<typeof EchoInputSchema>;

export const AssignResultSchema = z
  .object({
    assignments: z.array(
      z.union([
        z
          .object({ echoId: z.string(), topicId: z.string(), scope: EchoScopeSchema.optional() })
          .strict(),
        z
          .object({
            echoId: z.string(),
            newTopic: z
              .object({
                name: z.string().min(1).max(120),
                category: z.string().max(40).optional(),
              })
              .strict(),
            scope: EchoScopeSchema.optional(),
          })
          .strict(),
      ]),
    ),
  })
  .strict();
export type AssignResult = z.infer<typeof AssignResultSchema>;

export const RiskFlagSchema = z.enum([
  "named_person",
  "named_company",
  "appointment_or_dismissal",
  "lawsuit",
  "accident_or_casualty",
]);
export type RiskFlag = z.infer<typeof RiskFlagSchema>;

export const AttentionResultSchema = z
  .object({
    type: ContentTypeSchema,
    axes: z
      .object({
        significance: z.number().int().min(0).max(10),
        novelty: z.number().int().min(0).max(10),
        credibility: z.number().int().min(0).max(10),
        resonance: z.number().int().min(0).max(10),
        actionability: z.number().int().min(0).max(10),
      })
      .strict(),
  })
  .strict();
export type AttentionResult = z.infer<typeof AttentionResultSchema>;

export const BelongResultSchema = z
  .object({ notThisStory: z.array(z.string().min(1)).max(50) })
  .strict();
export type BelongResult = z.infer<typeof BelongResultSchema>;

export const SummarizeResultSchema = z
  .object({
    texts: z.array(
      z
        .object({
          lang: ModelLanguageSchema,
          title: z.string().min(1).max(160),
          body: z.string().min(1).max(1200),
        })
        .strict(),
    ),
    evidenceEchoIds: z.array(z.string()).min(1),
    riskFlags: z.array(RiskFlagSchema).default([]),
    criterion: z.string().min(1).max(600).optional(),
  })
  .strict();
export type SummarizeResult = z.infer<typeof SummarizeResultSchema>;

export const GUIDE_MIN_WAVES = 3;
export const GUIDE_PARAGRAPHS_MAX = 4;

export const GuideResultSchema = z
  .object({
    texts: z.array(
      z
        .object({
          lang: ModelLanguageSchema,
          title: z.string().min(1).max(120),
          paragraphs: z
            .array(
              z
                .object({
                  text: z.string().min(1).max(700),
                  refs: z.array(z.string().min(1).max(8)).min(1).max(12),
                })
                .strict(),
            )
            .min(1)
            .max(GUIDE_PARAGRAPHS_MAX),
        })
        .strict(),
    ),
  })
  .strict();
export type GuideResult = z.infer<typeof GuideResultSchema>;

export const CategorizeResultSchema = z
  .object({
    categories: z
      .array(
        z
          .object({
            ref: z.string().min(1).max(8),
            category: CategoryKeySchema,
          })
          .strict(),
      )
      .max(60),
  })
  .strict();
export type CategorizeResult = z.infer<typeof CategorizeResultSchema>;

export const LaunchNoteResultSchema = z
  .object({
    notes: z
      .array(
        z
          .object({
            ref: z.string().min(1).max(8),
            texts: z
              .array(
                z
                  .object({
                    lang: ModelLanguageSchema,
                    text: z.string().min(1).max(160),
                  })
                  .strict(),
              )
              .min(1)
              .max(4),
          })
          .strict(),
      )
      .max(30),
  })
  .strict();
export type LaunchNoteResult = z.infer<typeof LaunchNoteResultSchema>;
