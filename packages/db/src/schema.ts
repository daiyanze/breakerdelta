import { ChangeTypeSchema, SourceCategorySchema } from "@bd/contracts";
import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

function values<T extends string>(options: readonly T[]): [T, ...T[]] {
  return options as [T, ...T[]];
}

function oneOf(column: string, options: readonly string[]) {
  return sql.raw(`${column} IN (${options.map((o) => `'${o}'`).join(", ")})`);
}

export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  json: text("json").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export const settingsHistory = sqliteTable("settings_history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  json: text("json").notNull(),
  changedAt: integer("changed_at").notNull(),
});

export const sourceGroups = sqliteTable("source_groups", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  layer: integer("layer").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  minIntervalMinutes: integer("min_interval_minutes").notNull().default(60),
});

export const sourceFacts = sqliteTable(
  "source_facts",
  {
    groupId: text("group_id").primaryKey(),
    category: text("category", { enum: values(SourceCategorySchema.options) }).notNull(),
    delistedAt: integer("delisted_at"),
  },
  () => [check("source_facts_category", oneOf("category", SourceCategorySchema.options))],
);

export const sourceTexts = sqliteTable(
  "source_texts",
  {
    groupId: text("group_id").notNull(),
    lang: text("lang").notNull(),
    description: text("description").notNull(),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.lang] })],
);

export const sourceMembers = sqliteTable(
  "source_members",
  {
    groupId: text("group_id").notNull(),
    position: integer("position").notNull(),
    name: text("name").notNull(),
  },
  (t) => [primaryKey({ columns: [t.groupId, t.position] })],
);

export const runs = sqliteTable("runs", {
  slot: text("slot").primaryKey(),
  status: text("status", { enum: ["running", "done", "failed"] }).notNull(),
  startedAt: integer("started_at").notNull(),
  finishedAt: integer("finished_at"),
  leaseUntil: integer("lease_until"),
  rowsWritten: integer("rows_written"),
  retries: integer("retries").notNull().default(0),
  retriedAt: integer("retried_at"),
  retriedBy: text("retried_by"),
});

export const issues = sqliteTable("issues", {
  slot: text("slot").primaryKey(),
  number: integer("number").notNull().unique(),
});

export const runSteps = sqliteTable(
  "run_steps",
  {
    slot: text("slot").notNull(),
    step: text("step").notNull(),
    status: text("status", { enum: ["done", "failed"] }).notNull(),
    attempts: integer("attempts").notNull(),
    output: text("output"),
    error: text("error"),
    rowsWritten: integer("rows_written"),
    finishedAt: integer("finished_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.slot, t.step] })],
);

export const scanResults = sqliteTable(
  "scan_results",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slot: text("slot").notNull(),
    groupId: text("group_id").notNull(),
    ok: integer("ok", { mode: "boolean" }).notNull(),
    httpStatus: integer("http_status"),
    itemCount: integer("item_count").notNull().default(0),
    error: text("error"),
  },
  (t) => [
    index("scan_results_slot").on(t.slot),
    index("scan_results_group_ok").on(t.groupId, t.ok, t.slot),
  ],
);

export const echoes = sqliteTable(
  "echoes",
  {
    id: text("id").primaryKey(),
    url: text("url").notNull().unique(),
    groupId: text("group_id").notNull(),
    title: text("title").notNull(),
    lang: text("lang").notNull().default("und"),
    excerpt: text("excerpt"),
    publishedAt: integer("published_at"),
    firstSeenAt: integer("first_seen_at").notNull(),
    firstSlot: text("first_slot").notNull(),
    topicId: text("topic_id"),
    imageUrl: text("image_url"),
    imageWidth: integer("image_width"),
    imageHeight: integer("image_height"),
    scope: text("scope", { enum: ["pass", "block", "unknown"] }),
  },
  (t) => [
    index("echoes_topic").on(t.topicId),
    index("echoes_group").on(t.groupId, t.firstSeenAt),
    index("echoes_seen").on(t.firstSeenAt),
  ],
);

export const echoMetrics = sqliteTable(
  "echo_metrics",
  {
    echoId: text("echo_id").notNull(),
    slot: text("slot").notNull(),
    heat: real("heat").notNull().default(0),
    seenAt: integer("seen_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.echoId, t.slot] })],
);

export const TOPIC_STATES = ["echo", "up", "flat"] as const;

export const EVENT_STATES = ["echo", "resonance", "wave", "ebb", "closed"] as const;

export const topics = sqliteTable(
  "topics",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    state: text("state", { enum: TOPIC_STATES }).notNull().default("echo"),
    createdAt: integer("created_at").notNull(),
    formedAt: integer("formed_at"),
    wentFlatAt: integer("went_flat_at"),
    mergedInto: text("merged_into"),
    mergedAt: integer("merged_at"),
    importedFrom: text("imported_from"),
    legacySlug: text("legacy_slug"),
    category: text("category"),
    eventState: text("event_state", { enum: EVENT_STATES }),
  },
  (t) => [
    index("topics_state").on(t.state),
    uniqueIndex("topics_legacy_slug").on(t.legacySlug),
    check("topics_state", oneOf("state", TOPIC_STATES)),
  ],
);

export const topicAliases = sqliteTable(
  "topic_aliases",
  {
    topicId: text("topic_id").notNull(),
    alias: text("alias").notNull(),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.topicId, t.alias] }), index("topic_aliases_alias").on(t.alias)],
);

const TOPIC_EDIT_KINDS = ["merge", "split", "rename", "reassign"] as const;

export const topicEdits = sqliteTable(
  "topic_edits",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    kind: text("kind", { enum: TOPIC_EDIT_KINDS }).notNull(),
    topicId: text("topic_id").notNull(),
    otherTopicId: text("other_topic_id"),
    echoId: text("echo_id"),
    detail: text("detail"),
    editor: text("editor").notNull(),
    at: integer("at").notNull(),
  },
  (t) => [
    index("topic_edits_topic").on(t.topicId, t.at),
    check("topic_edits_kind", oneOf("kind", TOPIC_EDIT_KINDS)),
  ],
);

export const imageHides = sqliteTable(
  "image_hides",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    topicId: text("topic_id").notNull(),
    hidden: integer("hidden", { mode: "boolean" }).notNull(),
    editor: text("editor").notNull(),
    at: integer("at").notNull(),
  },
  (t) => [
    index("image_hides_topic").on(t.topicId, t.at),
    check("image_hides_hidden", sql`hidden IN (0, 1)`),
  ],
);

export const topicAttention = sqliteTable(
  "topic_attention",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    topicId: text("topic_id").notNull(),
    slot: text("slot").notNull(),
    vote: integer("vote").notNull(),
    participants: integer("participants").notNull(),
    contentType: text("content_type").notNull(),
    significance: integer("significance").notNull(),
    novelty: integer("novelty").notNull(),
    credibility: integer("credibility").notNull(),
    resonance: integer("resonance").notNull(),
    actionability: integer("actionability").notNull(),
    score: integer("score").notNull(),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    promptVersion: text("prompt_version"),
    at: integer("at").notNull(),
  },
  (t) => [
    index("topic_attention_topic").on(t.topicId, t.slot),
    check("topic_attention_vote", sql`vote IN (1, 2)`),
    check("topic_attention_score", sql`score BETWEEN 0 AND 100`),
  ],
);

export const echoChecks = sqliteTable(
  "echo_checks",
  {
    topicId: text("topic_id").notNull(),
    echoId: text("echo_id").notNull(),
    slot: text("slot").notNull(),
    belongs: integer("belongs", { mode: "boolean" }).notNull(),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    promptVersion: text("prompt_version"),
    at: integer("at").notNull(),
    removedAt: integer("removed_at"),
    restoredAt: integer("restored_at"),
    restoredBy: text("restored_by"),
  },
  (t) => [
    primaryKey({ columns: [t.topicId, t.echoId] }),
    index("echo_checks_at").on(t.at),
    index("echo_checks_echo").on(t.echoId),
    check("echo_checks_belongs", sql`belongs IN (0, 1)`),
  ],
);

export const topicHolds = sqliteTable(
  "topic_holds",
  {
    slot: text("slot").notNull(),
    topicId: text("topic_id").notNull(),
    reason: text("reason", { enum: ["waiting", "mostly_off"] }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.slot, t.topicId] }),
    index("topic_holds_topic").on(t.topicId, t.slot),
    check("topic_holds_reason", sql`reason IN ('waiting', 'mostly_off')`),
  ],
);

export const wavePoints = sqliteTable(
  "wave_points",
  {
    slot: text("slot").notNull(),
    topicId: text("topic_id").notNull(),
    state: text("state", { enum: TOPIC_STATES }).notNull(),
    height: real("height").notNull(),
    rank: integer("rank"),
    sourceCount: integer("source_count").notNull(),
    echoCount: integer("echo_count").notNull(),
    newParticipants: integer("new_participants"),
  },
  (t) => [
    primaryKey({ columns: [t.slot, t.topicId] }),
    index("wave_points_topic").on(t.topicId, t.slot),
    check("wave_points_state", oneOf("state", TOPIC_STATES)),
  ],
);

export const eventPoints = sqliteTable(
  "event_points",
  {
    slot: text("slot").notNull(),
    topicId: text("topic_id").notNull(),
    state: text("state", { enum: EVENT_STATES }).notNull(),
    early: real("early").notNull(),
    heat: real("heat").notNull(),
    peakHeat: real("peak_heat").notNull(),
    waveAt: integer("wave_at"),
    firstSeenAt: integer("first_seen_at").notNull(),
    leadHours: real("lead_hours"),
    toWaveHours: real("to_wave_hours"),
    momentum: integer("momentum").notNull(),
    rising: integer("rising", { mode: "boolean" }).notNull(),
    participants: integer("participants").notNull(),
    revision: integer("revision").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.slot, t.topicId] }),
    index("event_points_topic").on(t.topicId, t.slot),
    check("event_points_state", oneOf("state", EVENT_STATES)),
  ],
);

export const eventDeliveries = sqliteTable(
  "event_deliveries",
  {
    eventId: text("event_id").notNull(),
    revision: integer("revision").notNull(),
    kind: text("kind", { enum: ["alert", "digest"] }).notNull(),
    reason: text("reason"),
    at: integer("at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.eventId, t.revision, t.kind, t.at] }),
    check("event_deliveries_kind", sql`kind IN ('alert', 'digest')`),
  ],
);

const SUMMARY_REASONS = ["formed", "new_echoes", "rewrite"] as const;

export const summaries = sqliteTable(
  "summaries",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id").notNull(),
    version: integer("version"),
    status: text("status", { enum: ["published", "discarded"] }).notNull(),
    reason: text("reason", { enum: SUMMARY_REASONS }).notNull(),
    writer: text("writer").notNull(),
    unverified: integer("unverified", { mode: "boolean" }).notNull().default(false),
    factsNotFound: integer("facts_not_found", { mode: "boolean" }).notNull().default(false),
    sourceTextRead: integer("source_text_read", { mode: "boolean" }).notNull().default(true),
    riskFlags: text("risk_flags").notNull().default("[]"),
    slot: text("slot").notNull(),
    createdAt: integer("created_at").notNull(),
    model: text("model"),
    promptVersion: text("prompt_version"),
  },
  (t) => [
    uniqueIndex("summaries_version").on(t.topicId, t.version),
    check("summaries_reason", oneOf("reason", SUMMARY_REASONS)),
    check(
      "summaries_version",
      sql.raw(
        "(status = 'published' AND version IS NOT NULL) OR (status = 'discarded' AND version IS NULL)",
      ),
    ),
  ],
);

export const summaryTexts = sqliteTable(
  "summary_texts",
  {
    summaryId: text("summary_id").notNull(),
    lang: text("lang").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
  },
  (t) => [primaryKey({ columns: [t.summaryId, t.lang] })],
);

export const summaryEvidence = sqliteTable(
  "summary_evidence",
  {
    summaryId: text("summary_id").notNull(),
    echoId: text("echo_id").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.summaryId, t.echoId] }),
    index("summary_evidence_echo").on(t.echoId),
  ],
);

export const REPORT_KINDS = ["daily", "weekly", "monthly"] as const;

export const reportGuides = sqliteTable(
  "report_guides",
  {
    id: text("id").primaryKey(),
    kind: text("kind", { enum: REPORT_KINDS }).notNull(),
    period: text("period").notNull(),
    version: integer("version"),
    status: text("status", { enum: ["published", "discarded"] }).notNull(),
    failed: text("failed"),
    final: integer("final", { mode: "boolean" }).notNull().default(false),
    slot: text("slot").notNull(),
    writer: text("writer").notNull(),
    model: text("model"),
    promptVersion: text("prompt_version"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [
    index("report_guides_period").on(t.kind, t.period, t.createdAt),
    check("report_guides_kind", oneOf("kind", REPORT_KINDS)),
    check("report_guides_status", sql`status IN ('published', 'discarded')`),
    check("report_guides_final", sql`final IN (0, 1)`),
  ],
);

export const reportGuideTexts = sqliteTable(
  "report_guide_texts",
  {
    guideId: text("guide_id").notNull(),
    lang: text("lang").notNull(),
    title: text("title").notNull(),
    paragraphs: text("paragraphs").notNull(),
  },
  (t) => [primaryKey({ columns: [t.guideId, t.lang] })],
);

export const launchNotes = sqliteTable(
  "launch_notes",
  {
    echoId: text("echo_id").notNull(),
    lang: text("lang").notNull(),
    slot: text("slot").notNull(),
    text: text("text").notNull(),
    writer: text("writer").notNull(),
    model: text("model"),
    promptVersion: text("prompt_version"),
    createdAt: integer("created_at").notNull(),
  },
  (t) => [primaryKey({ columns: [t.echoId, t.lang, t.slot] })],
);

export const events = sqliteTable(
  "events",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    type: text("type", { enum: values(ChangeTypeSchema.options) }).notNull(),
    topicId: text("topic_id").notNull(),
    slot: text("slot").notNull(),
    at: integer("at").notNull(),
    summaryId: text("summary_id"),
    verdictId: text("verdict_id"),
    correctionId: text("correction_id"),
    detail: text("detail"),
  },
  (t) => [
    uniqueIndex("events_formed_once").on(t.topicId).where(sql`type = 'wave_formed'`),
    uniqueIndex("events_detected_once")
      .on(t.topicId, t.type, t.slot)
      .where(sql`type IN ('wave_rising', 'went_flat')`),
    uniqueIndex("events_summary_once").on(t.summaryId).where(sql`type = 'summary_updated'`),
    index("events_slot").on(t.slot),
    check("events_type", oneOf("type", ChangeTypeSchema.options)),
  ],
);

export const predictions = sqliteTable(
  "predictions",
  {
    id: text("id").primaryKey(),
    topicId: text("topic_id").notNull().unique(),
    summaryId: text("summary_id").notNull(),
    lang: text("lang").notNull(),
    criterion: text("criterion").notNull(),
    hash: text("hash").notNull(),
    registeredAt: integer("registered_at").notNull(),
    dueAt: integer("due_at").notNull(),
  },
  (t) => [index("predictions_due").on(t.dueAt)],
);

const VERDICT_STATUSES = ["proposed", "confirmed"] as const;
const OUTCOMES = ["hit", "partial", "miss", "undetermined"] as const;

export const verdicts = sqliteTable(
  "verdicts",
  {
    id: text("id").primaryKey(),
    predictionId: text("prediction_id").notNull(),
    outcome: text("outcome", { enum: OUTCOMES }).notNull(),
    status: text("status", { enum: VERDICT_STATUSES }).notNull(),
    lang: text("lang").notNull(),
    reason: text("reason").notNull(),
    evidenceIds: text("evidence_ids").notNull().default("[]"),
    revises: text("revises"),
    writer: text("writer"),
    editor: text("editor"),
    decidedAt: integer("decided_at").notNull(),
  },
  (t) => [
    index("verdicts_prediction").on(t.predictionId, t.decidedAt),
    check("verdicts_outcome", oneOf("outcome", OUTCOMES)),
    check("verdicts_status", oneOf("status", VERDICT_STATUSES)),
  ],
);

export const EVIDENCE_KINDS = ["news", "pageviews"] as const;

export const evidence = sqliteTable(
  "evidence",
  {
    id: text("id").primaryKey(),
    predictionId: text("prediction_id").notNull(),
    sourceId: text("source_id").notNull(),
    kind: text("kind", { enum: EVIDENCE_KINDS }).notNull(),
    url: text("url").notNull(),
    title: text("title").notNull(),
    publisher: text("publisher").notNull(),
    publishedAt: integer("published_at"),
    detail: text("detail"),
    fetchedAt: integer("fetched_at").notNull(),
  },
  (t) => [
    index("evidence_prediction").on(t.predictionId),
    check("evidence_kind", oneOf("kind", EVIDENCE_KINDS)),
  ],
);

export const reviewAttempts = sqliteTable("review_attempts", {
  predictionId: text("prediction_id").primaryKey(),
  attempts: integer("attempts").notNull(),
  lastAttemptAt: integer("last_attempt_at").notNull(),
});

const CORRECTION_KINDS = ["correction", "withdrawal"] as const;

export const corrections = sqliteTable(
  "corrections",
  {
    id: text("id").primaryKey(),
    summaryId: text("summary_id").notNull(),
    kind: text("kind", { enum: CORRECTION_KINDS }).notNull(),
    editor: text("editor").notNull(),
    at: integer("at").notNull(),
  },
  (t) => [
    index("corrections_summary").on(t.summaryId),
    check("corrections_kind", oneOf("kind", CORRECTION_KINDS)),
  ],
);

export const correctionTexts = sqliteTable(
  "correction_texts",
  {
    correctionId: text("correction_id").notNull(),
    lang: text("lang").notNull(),
    text: text("text").notNull(),
  },
  (t) => [primaryKey({ columns: [t.correctionId, t.lang] })],
);

export const MODEL_TASKS = ["assign", "summarize"] as const;
export const MODEL_CALL_OUTCOMES = ["ok", "invalid", "error"] as const;

export const modelCalls = sqliteTable(
  "model_calls",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slot: text("slot").notNull(),
    task: text("task", { enum: MODEL_TASKS }).notNull(),
    provider: text("provider").notNull(),
    model: text("model").notNull(),
    promptVersion: text("prompt_version"),
    outcome: text("outcome", { enum: MODEL_CALL_OUTCOMES }).notNull(),
    fallback: integer("fallback", { mode: "boolean" }).notNull().default(false),
    promptTokens: integer("prompt_tokens"),
    completionTokens: integer("completion_tokens"),
    totalTokens: integer("total_tokens"),
    failure: text("failure"),
    httpStatus: integer("http_status"),
    retryAfterSeconds: integer("retry_after_seconds"),
    limitWindow: text("limit_window"),
    at: integer("at").notNull(),
  },
  (t) => [
    index("model_calls_slot").on(t.slot),
    check("model_calls_task", oneOf("task", MODEL_TASKS)),
    check("model_calls_outcome", oneOf("outcome", MODEL_CALL_OUTCOMES)),
  ],
);

export const MODEL_JOB_TASKS = ["summarize"] as const;
export const MODEL_JOB_STATUSES = [
  "pending",
  "answered",
  "failed",
  "used",
  "rejected",
  "expired",
] as const;
export type ModelJobStatus = (typeof MODEL_JOB_STATUSES)[number];

export const modelJobs = sqliteTable(
  "model_jobs",
  {
    id: text("id").primaryKey(),
    task: text("task", { enum: MODEL_JOB_TASKS }).notNull(),
    topicId: text("topic_id").notNull(),
    reason: text("reason").notNull(),
    createdSlot: text("created_slot").notNull(),
    promptVersion: text("prompt_version"),
    status: text("status", { enum: MODEL_JOB_STATUSES }).notNull(),
    createdAt: integer("created_at").notNull(),
    answeredAt: integer("answered_at"),
    model: text("model"),
    answerId: text("answer_id"),
    usedSlot: text("used_slot"),
  },
  (t) => [
    uniqueIndex("model_jobs_open")
      .on(t.topicId, t.task)
      .where(sql`status IN ('pending', 'answered')`),
    index("model_jobs_topic").on(t.topicId, t.task, t.createdAt),
    index("model_jobs_pending").on(t.createdAt).where(sql`status = 'pending'`),
    index("model_jobs_created").on(t.createdAt),
    check("model_jobs_task", oneOf("task", MODEL_JOB_TASKS)),
    check("model_jobs_status", oneOf("status", MODEL_JOB_STATUSES)),
  ],
);

export const assignJobs = sqliteTable(
  "assign_jobs",
  {
    id: text("id").primaryKey(),
    createdSlot: text("created_slot").notNull(),
    promptVersion: text("prompt_version"),
    status: text("status", { enum: MODEL_JOB_STATUSES }).notNull(),
    createdAt: integer("created_at").notNull(),
    answeredAt: integer("answered_at"),
    model: text("model"),
    answerId: text("answer_id"),
    usedSlot: text("used_slot"),
  },
  (t) => [
    index("assign_jobs_open")
      .on(t.createdAt)
      .where(sql`status IN ('pending', 'answered', 'failed')`),
    index("assign_jobs_created").on(t.createdAt),
    check("assign_jobs_status", oneOf("status", MODEL_JOB_STATUSES)),
  ],
);

const DESK_METHODS = ["local", "password", "access", "proxy"] as const;

export const deskAudit = sqliteTable(
  "desk_audit",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    editor: text("editor").notNull(),
    method: text("method", { enum: DESK_METHODS }).notNull(),
    action: text("action").notNull(),
    detail: text("detail"),
    at: integer("at").notNull(),
  },
  (t) => [
    index("desk_audit_action").on(t.method, t.action, t.at),
    check("desk_audit_method", oneOf("method", DESK_METHODS)),
  ],
);

const SETUP_STEPS = ["summaries", "sources", "scan", "finished"] as const;

export const setupSteps = sqliteTable(
  "setup_steps",
  {
    step: text("step", { enum: SETUP_STEPS }).primaryKey(),
    choice: text("choice"),
    editor: text("editor").notNull(),
    at: integer("at").notNull(),
  },
  () => [check("setup_steps_step", oneOf("step", SETUP_STEPS))],
);
