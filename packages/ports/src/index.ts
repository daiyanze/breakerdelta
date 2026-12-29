export type SqlValue = string | number | bigint | Uint8Array | null;

export type Row = Record<string, SqlValue>;

export interface Statement {
  sql: string;
  params?: readonly SqlValue[];
}

export interface Database {
  all<T = Row>(sql: string, ...params: SqlValue[]): Promise<T[]>;
  values(sql: string, ...params: SqlValue[]): Promise<SqlValue[][]>;
  first<T = Row>(sql: string, ...params: SqlValue[]): Promise<T | null>;
  run(sql: string, ...params: SqlValue[]): Promise<{ changes: number }>;
  batch(statements: readonly Statement[]): Promise<void>;
  rowsWritten?(): number;
}

export interface Blobs {
  get(key: string): Promise<Uint8Array | null>;
  put(key: string, body: Uint8Array | string, contentType?: string): Promise<void>;
  delete(key: string): Promise<void>;
  list(prefix: string): Promise<string[]>;
}

export interface Clock {
  now(): number;
}

export interface PurgeRequest {
  slot: string;
  topicIds: string[];
}

export interface PurgeResult {
  purged: number;
}

export interface SiteCache {
  purge(request: PurgeRequest): Promise<PurgeResult>;
}

export type CardOrientation = "landscape" | "tall";

export interface ShareCardRequest {
  orientation: CardOrientation;
  url: string;
  siteName: string;
  data: unknown;
}

export interface ShareCards {
  card(request: ShareCardRequest): Promise<Uint8Array>;
}

export type DeskSignInMethod = "local" | "password" | "access" | "proxy";

export interface DeskEditor {
  id: string;
  method: DeskSignInMethod;
}

export interface DeskSignInAttempt {
  editor: DeskEditor;
  matched: boolean;
}

export type DeskSignInResult =
  | { kind: "ok"; sessionUntil: number }
  | { kind: "wrong"; triesLeft: number }
  | { kind: "paused"; until: number };

export interface DeskSettingChange {
  key: string;
  from: unknown;
  to: unknown;
}

export interface DeskSettingsView {
  current: Record<string, unknown>;
  updatedAt: string | null;
  history: { changedAt: string; changes: DeskSettingChange[] }[];
  version: string;
}

export interface DeskSettingIssue {
  key: string;
  code: string;
  limit?: number;
  message: string;
}

export type DeskSettingsResult =
  | { kind: "saved"; changes: DeskSettingChange[] }
  | { kind: "unchanged" }
  | { kind: "invalid"; issues: DeskSettingIssue[] }
  | { kind: "conflict" };

export interface DeskActions {
  signIn(attempt: DeskSignInAttempt): Promise<DeskSignInResult>;
  signOut(editor: DeskEditor): Promise<void>;
  pausedUntil(): Promise<number | null>;
  setSourceGroup(editor: DeskEditor, change: SourceGroupChange): Promise<SourceGroupResult>;
  settings(): Promise<DeskSettingsView>;
  changeSettings(
    editor: DeskEditor,
    patch: Record<string, unknown>,
    version: string,
  ): Promise<DeskSettingsResult>;
  mergeTopics(editor: DeskEditor, change: TopicMerge): Promise<TopicEditResult>;
  splitTopic(editor: DeskEditor, change: TopicSplit): Promise<TopicEditResult>;
  renameTopic(editor: DeskEditor, change: TopicRename): Promise<TopicEditResult>;
  reassignEcho(editor: DeskEditor, change: EchoReassign): Promise<TopicEditResult>;
  restoreEchoes(editor: DeskEditor, change: EchoRestore): Promise<TopicEditResult>;
  setTopicImage(editor: DeskEditor, change: TopicImage): Promise<TopicEditResult>;
  withdrawSummary(editor: DeskEditor, fix: SummaryFix): Promise<SummaryFixResult>;
  correctSummary(editor: DeskEditor, fix: SummaryFix): Promise<SummaryFixResult>;
  sourceGroups(): Promise<DeskSourceGroup[]>;
  findTopics(query: string): Promise<DeskTopic[]>;
  echoChecks(): Promise<DeskEchoChecks>;
  summaries(): Promise<DeskSummary[]>;
  scans(): Promise<DeskScan[]>;
  retrySlot(editor: DeskEditor, slot: string): Promise<DeskRetryResult>;
  setup(): Promise<DeskSetup>;
  setupName(editor: DeskEditor, name: string): Promise<DeskNameResult>;
  setupSummaries(editor: DeskEditor, choice: DeskSummariesChoice): Promise<DeskSummariesResult>;
  useDefaultChains(editor: DeskEditor, version: string): Promise<DeskSettingsResult>;
  setupSources(editor: DeskEditor, enabled: readonly string[]): Promise<{ kind: "ok" }>;
  startScan(editor: DeskEditor): Promise<DeskScanStart>;
  findDeletable(choice: DeskDeleteChoice): Promise<DeskDeletableList>;
  deleteTopics(editor: DeskEditor, choice: DeskDeleteChoice): Promise<DeskDeleteResult>;
}

export interface DeskDeleteFilter {
  quietDays: number;
  kind: "echo" | "wave" | "both";
  groupId?: string;
}

export type DeskDeleteChoice = { topicIds: string[] } | { filter: DeskDeleteFilter };

export interface DeskDeletable {
  id: string;
  slug: string;
  name: string;
  wave: boolean;
  echoCount: number;
  lastSeenAt: number;
}

export interface DeskDeletableList {
  topics: DeskDeletable[];
  total: number;
  echoes: number;
}

export type DeskDeleteResult =
  | { kind: "ok"; topics: number; echoes: number; more: number; purged: boolean }
  | { kind: "running" }
  | { kind: "none" }
  | { kind: "invalid" };

export interface DeskMailDraft {
  template: string;
  to: "all" | "morning" | "weekly";
  subject: string;
  versions: Record<string, Record<string, string>>;
}

export interface DeskMailTemplate {
  name: string;
  fields: string[];
  required: string[];
}

export interface DeskMailSendLine {
  id: string;
  kind: string;
  subject: string | null;
  editionKey: string | null;
  status: "sending" | "sent" | "held";
  at: number;
  to: number;
  delivered: number;
  failed: number;
  bounced: number;
  retrying: number;
}

export interface DeskMailAudience {
  morning: Record<string, number>;
  weekly: Record<string, number>;
}

export interface DeskMailView {
  available: boolean;
  next: {
    kind: "morning";
    day: string;
    when: "today" | "tomorrow";
    time: string;
    timeZone: string;
    recipients: number;
    held: boolean;
  };
  templates: DeskMailTemplate[];
  audience: DeskMailAudience;
  delivery: {
    method: "off" | "smtp" | "cloudflare";
    fromName: string;
    fromAddress: string;
    sendTime: string;
    weeklyDay: number;
    timeZone: string;
    replyTo: string;
    version: string;
    smtp: { host: string; port: string; user: string; passwordSet: boolean };
  };
  sends: DeskMailSendLine[];
  counts: { morning: number; weekly: number; pending: number; paused: number };
  bouncesToStop: number;
  addLimit: number;
}

export interface DeskMailPerson {
  id: string;
  email: string;
  lang: string;
  edition: "morning" | "weekly";
  status: "pending" | "confirmed" | "unsubscribed";
  addedVia: "form" | "desk";
  addedBy: string | null;
  addedAt: number;
  confirmedAt: number | null;
  lastDelivered: number | null;
  bouncesInARow: number;
  stopped: boolean;
}

export interface DeskMailFile {
  filename: string;
  type: string;
  body: string;
}

export type DeskMailResult =
  | { kind: "ok" }
  | { kind: "invalid"; missing: string[] }
  | { kind: "unavailable" };

export interface DeskMailAdd {
  emails: string[];
  edition: "morning" | "weekly";
  lang: string;
  how: "confirm" | "confirmed";
  asked: boolean;
}

export type DeskMailAddResult =
  | { kind: "added"; added: number; skipped: string[]; invalid: string[]; overLimit: number }
  | { kind: "not_asked" }
  | { kind: "unavailable" };

export interface DeskDomainLine {
  record: "spf" | "dkim" | "dmarc";
  ok: boolean | null;
  name: string;
  add: string;
}

export type DeskDomainCheck =
  | { kind: "checked"; domain: string; at: number; lines: DeskDomainLine[] }
  | { kind: "no_domain" }
  | { kind: "failed"; at: number };

export interface DeskMail {
  mailView(): Promise<DeskMailView>;
  mailPreviewEdition(lang: string): Promise<string | null>;
  mailPreviewDraft(draft: DeskMailDraft, lang: string): Promise<string>;
  mailTestEdition(editor: DeskEditor, to: string, lang: string): Promise<DeskMailResult>;
  mailTestDraft(editor: DeskEditor, draft: DeskMailDraft, to: string): Promise<DeskMailResult>;
  mailHold(editor: DeskEditor): Promise<DeskMailResult>;
  mailRelease(editor: DeskEditor): Promise<DeskMailResult>;
  mailSend(editor: DeskEditor, draft: DeskMailDraft): Promise<DeskMailResult>;
  mailAdd(editor: DeskEditor, add: DeskMailAdd): Promise<DeskMailAddResult>;
  mailSaveDelivery(
    editor: DeskEditor,
    patch: Record<string, unknown>,
    version: string,
  ): Promise<DeskSettingsResult>;
  mailCheckDomain(editor: DeskEditor): Promise<DeskDomainCheck>;
  mailFind(editor: DeskEditor, email: string): Promise<DeskMailPerson | null>;
  mailExportPerson(editor: DeskEditor, id: string): Promise<DeskMailFile | null>;
  mailDelete(editor: DeskEditor, id: string): Promise<{ kind: "deleted" | "missing" }>;
  mailResume(
    editor: DeskEditor,
    id: string,
  ): Promise<{ kind: "resumed" | "not_paused" | "missing" }>;
  mailExportList(editor: DeskEditor): Promise<DeskMailFile>;
}

export interface KeyStore {
  kind: "file" | "secret";
  put(ref: string, key: string): Promise<void>;
}

export interface DeskSetupPreset {
  id: string;
  name: string | null;
  keyRef: string | null;
  keyRefs?: string[];
}

export interface DeskChainStatus {
  task: "assign" | "summarize";
  providers: number;
  usable: number;
}

export interface DeskSetup {
  finished: boolean;
  name: string | null;
  summaries: { choice: string } | null;
  chains: DeskChainStatus[];
  sources: boolean;
  firstScan: "none" | "running" | "done" | "failed";
  keys: KeyStore["kind"];
  presets: DeskSetupPreset[];
  groups: DeskSourceGroup[];
}

export type DeskNameRefusal = "empty" | "long" | "reserved";

export type DeskNameResult = { kind: "ok" } | { kind: "refused"; reason: DeskNameRefusal };

export interface DeskSummariesChoice {
  preset: string;
  key?: string;
}

export type DeskSetupFailure = "wrong_key" | "no_credit" | "no_answer" | "no_key";

export type DeskSummariesResult =
  | { kind: "ok"; ms: number }
  | { kind: "skipped" }
  | { kind: "failed"; reason: DeskSetupFailure }
  | { kind: "unknown" };

export type DeskScanStart = { kind: "started" } | { kind: "running" } | { kind: "done" };

export interface DeskSourceGroup {
  id: string;
  name: string;
  enabled: boolean;
  minIntervalMinutes: number;
}

export interface DeskTopic {
  id: string;
  slug: string;
  name: string;
  state: "echo" | "up" | "flat";
  titles: { lang: string; text: string }[];
  echoCount: number;
  sourceCount: number;
  echoes: { id: string; title: string; lang: string; group: string }[];
  edits: { kind: "merge" | "split" | "rename" | "reassign"; at: number; editor: string }[];
  deletable: boolean;
}

export interface DeskEchoChecks {
  days: number;
  checked: number;
  off: number;
  restored: number;
  topics: {
    id: string;
    slug: string;
    name: string;
    titles: { lang: string; text: string }[];
    doubtful: boolean;
    echoes: {
      id: string;
      title: string;
      lang: string;
      group: string;
      state: "recorded" | "removed" | "restored";
    }[];
  }[];
}

export interface DeskSummary {
  id: string;
  topicId: string;
  slug: string;
  version: number;
  titles: { lang: string; text: string }[];
  publishedAt: number;
  withdrawn: boolean;
}

export interface DeskScan {
  slot: string;
  status: "running" | "done" | "failed";
  startedAt: number;
  finishedAt: number | null;
  retries: number;
  retriedAt: number | null;
  retriedBy: string | null;
  retryable: boolean;
  retrying: boolean;
  retryFailed: string | null;
  failedStep: { step: string; error: string } | null;
  groups: number;
  failed: string[];
  newEchoes: number;
  summaries: number;
  models: DeskScanModels[];
  summarize: { failed: number; queued: number; noChain: number } | null;
}

export interface DeskScanModels {
  task: string;
  ok: number;
  invalid: number;
  error: number;
  fallbacks: number;
  failures: DeskScanFailure[];
}

export interface DeskScanFailure {
  kind: string;
  provider: string;
  count: number;
}

export type DeskRetryResult =
  | { kind: "started"; groups: number }
  | { kind: "nothing" }
  | { kind: "running" }
  | { kind: "limited"; until: number }
  | { kind: "unknown" };

export interface SummaryFix {
  summaryId: string;
  topicId?: string;
  texts?: { lang: string; text: string }[];
}

export type SummaryFixResult =
  | { kind: "ok"; correctionId: string; purged: boolean }
  | { kind: "unknown" }
  | { kind: "invalid" }
  | { kind: "withdrawn" };

export interface TopicMerge {
  from: string;
  into: string;
}

export interface TopicSplit {
  topicId: string;
  echoIds: string[];
  name?: string;
}

export interface TopicRename {
  topicId: string;
  name: string;
}

export interface TopicImage {
  topicId: string;
  hidden: boolean;
}

export interface EchoReassign {
  echoId: string;
  topicId: string;
}

export interface EchoRestore {
  topicId: string;
  echoIds: string[];
}

export type TopicEditResult =
  | { kind: "ok"; topicId: string; slug: string }
  | { kind: "unknown" }
  | { kind: "invalid" };

export interface SourceGroupChange {
  groupId: string;
  enabled?: boolean;
  minIntervalMinutes?: number;
}

export type SourceGroupResult =
  | { kind: "ok"; enabled: boolean; minIntervalMinutes: number }
  | { kind: "unknown" }
  | { kind: "invalid" };

export interface SubscribeRequest {
  email: string;
  lang: string;
  client: string;
  trap: string;
  since: number | null;
  reports?: readonly string[];
}

export type SubscribeResult = { kind: "sent" } | { kind: "invalid" } | { kind: "refused" };

export interface SubscriberView {
  address: string;
  edition: "daily" | "weekly";
  reports: { daily: boolean; weekly: boolean; monthly: boolean };
  language: string;
  next: "today" | "tomorrow" | "weekday";
  time: string;
  weeklyDay: number;
  follows: { categories: string[]; topics: { id: string; slug: string }[] };
  categories: string[];
  token: string;
}

export type ConfirmResult =
  | {
      kind: "confirmed";
      subscriber: SubscriberView;
      first: { day: "today" | "tomorrow"; time: string };
    }
  | { kind: "already"; address: string; first: { day: "today" | "tomorrow"; time: string } }
  | { kind: "expired"; token: string; address: string }
  | { kind: "invalid" };

export type SubscriptionResult =
  | { kind: "prefs"; subscriber: SubscriberView }
  | { kind: "unsubscribed"; subscriber: SubscriberView }
  | { kind: "invalid" };

export interface SubscriptionChoice {
  edition: string;
  language: string;
  reports?: readonly string[];
  follows?: { categories: readonly string[]; topics: readonly string[] };
}

export interface Subscriptions {
  subscribe(request: SubscribeRequest): Promise<SubscribeResult>;
  confirm(token: string): Promise<ConfirmResult>;
  confirmAgain(token: string): Promise<{ kind: "sent"; address: string } | { kind: "invalid" }>;
  weekly(token: string, from: "link" | "button"): Promise<SubscriptionResult>;
  daily(token: string, from: "link" | "button"): Promise<SubscriptionResult>;
  save(token: string, choice: SubscriptionChoice): Promise<SubscriptionResult>;
  view(token: string): Promise<SubscriptionResult>;
  follow(token: string, slug: string): Promise<SubscriptionResult>;
  undo(token: string): Promise<SubscriptionResult>;
  unsubscribe(token: string): Promise<SubscriptionResult>;
}

export interface OutgoingMail {
  from: { email: string; name: string };
  to: string;
  subject: string;
  html: string;
  text: string;
  headers: Readonly<Record<string, string>>;
}

export type MailOutcome =
  | { kind: "sent" }
  | { kind: "bounced"; error: string }
  | { kind: "retry"; error: string };

export interface MailTransport {
  readonly name: "smtp" | "cloudflare";
  send(mail: OutgoingMail): Promise<MailOutcome>;
  close(): Promise<void>;
}

export interface TcpSocket {
  readable: ReadableStream<Uint8Array>;
  writable: WritableStream<Uint8Array>;
  startTls?(host: string): Promise<TcpSocket>;
  close(): Promise<void>;
}

export type TcpConnect = (
  host: string,
  port: number,
  options: { tls: boolean },
) => Promise<TcpSocket>;
