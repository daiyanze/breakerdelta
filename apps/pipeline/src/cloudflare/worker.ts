import { WorkerEntrypoint } from "cloudflare:workers";
import { drizzleOver } from "@bd/db";
import { d1Database } from "@bd/db/d1";
import type { Rendered } from "@bd/mail";
import type {
  ConfirmResult,
  DeskActions,
  DeskDeletableList,
  DeskDeleteChoice,
  DeskDeleteResult,
  DeskDomainCheck,
  DeskEchoChecks,
  DeskEditor,
  DeskMail,
  DeskMailAdd,
  DeskMailAddResult,
  DeskMailDraft,
  DeskMailFile,
  DeskMailPerson,
  DeskMailResult,
  DeskMailView,
  DeskNameResult,
  DeskRetryResult,
  DeskScan,
  DeskScanStart,
  DeskSettingsResult,
  DeskSettingsView,
  DeskSetup,
  DeskSignInAttempt,
  DeskSignInResult,
  DeskSourceGroup,
  DeskSummariesChoice,
  DeskSummariesResult,
  DeskSummary,
  DeskTopic,
  EchoReassign,
  EchoRestore,
  ShareCardRequest,
  ShareCards,
  SiteCache,
  SourceGroupChange,
  SourceGroupResult,
  SubscribeRequest,
  SubscribeResult,
  SubscriptionChoice,
  SubscriptionResult,
  Subscriptions,
  SummaryFix,
  SummaryFixResult,
  TopicEditResult,
  TopicImage,
  TopicMerge,
  TopicRename,
  TopicSplit,
} from "@bd/ports";
import { createShareCards } from "../cards/index.ts";
import { createPipeline, type Pipeline, pipelineConfig } from "../core/app.ts";
import { createDeskActions } from "../core/desk.ts";
import type { EmailSendingBinding } from "../core/mail/cloudflare.ts";
import { sendConfirmMail } from "../core/mail/confirm.ts";
import { createDeskMail } from "../core/mail/desk.ts";
import type { MailDeps } from "../core/mail/step.ts";
import { transportFor } from "../core/mail/transport.ts";
import {
  type ConfirmInput,
  confirmEmail,
  type MorningInput,
  morningEmail,
  type WeeklyInput,
  weeklyEmail,
} from "../core/mail.ts";
import { parseProviderKeyHosts, stringVars } from "../core/model.ts";
import { peekSettings } from "../core/settings.ts";
import {
  createSubscribeLimit,
  createSubscriptions,
  type SubscribeLimit,
} from "../core/subscribe/subscriptions.ts";
import type { WorkersAi } from "../core/workers-ai.ts";
import { engine } from "./cards.ts";
import { r2Blobs } from "./r2.ts";

export interface Env {
  DB: D1Database;
  BLOBS: R2Bucket;
  SITE?: SiteCache;
  AI?: { run(model: string, inputs: object): Promise<unknown> };
  PROBE_TOKEN?: string;
  BD_PROVIDER_KEYS?: string;
  REPORT_TOKEN?: string;
  BD_JOBS_TOKEN?: string;
  MODEL_DRIVER?: string;
  PRIVATE_DB?: D1Database;
  EMAIL?: EmailSendingBinding;
  SUBSCRIBE_SECRET?: string;
  SITE_ORIGIN?: string;
  SUBSCRIBE_LIMITER?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

const workersAiOf = (ai: NonNullable<Env["AI"]>): WorkersAi => ({
  run: (model, inputs) => ai.run(model, inputs),
});
const secretsOf = (env: Env) => stringVars(env as unknown as Record<string, unknown>);
const originOf = (env: Env) => (env.SITE_ORIGIN ?? "").replace(/\/+$/, "");
const transportOf = (env: Env) => (settings: Parameters<typeof transportFor>[0]) =>
  transportFor(settings, {
    secret: secretsOf(env),
    ...(env.EMAIL ? { emailBinding: env.EMAIL } : {}),
  });

function mailDeps(env: Env): MailDeps | undefined {
  if (!env.PRIVATE_DB || !env.SUBSCRIBE_SECRET) return undefined;
  return {
    privateDb: d1Database(env.PRIVATE_DB),
    contentDb: d1Database(env.DB),
    transport: transportOf(env),
    secret: env.SUBSCRIBE_SECRET,
    origin: originOf(env),
    writerOutsideSettings: (env.MODEL_DRIVER ?? "") !== "",
  };
}

function pipeline(env: Env): Pipeline {
  const mail = mailDeps(env);
  return createPipeline(
    {
      db: d1Database(env.DB),
      clock: { now: () => Date.now() },
      blobs: r2Blobs(env.BLOBS),
      ...(env.SITE ? { site: env.SITE } : {}),
      secret: secretsOf(env),
      ...(env.AI ? { workersAi: workersAiOf(env.AI) } : {}),
      ...(mail ? { mail } : {}),
      ...(env.PRIVATE_DB ? { privateDb: d1Database(env.PRIVATE_DB) } : {}),
    },
    pipelineConfig(env),
  );
}

export class ShareCardsEntrypoint extends WorkerEntrypoint<Env> implements ShareCards {
  card(request: ShareCardRequest): Promise<Uint8Array> {
    return createShareCards(r2Blobs(this.env.BLOBS), engine).card(request);
  }
}

export class DeskEntrypoint extends WorkerEntrypoint<Env> implements DeskActions, DeskMail {
  private actions(): DeskActions {
    const env = this.env;
    return createDeskActions(d1Database(env.DB), { now: () => Date.now() }, env.SITE, {
      keys: { kind: "secret", put: async () => {} },
      secret: stringVars(env as unknown as Record<string, unknown>),
      modelFetch: fetch,
      startRun: () => this.ctx.waitUntil(pipeline(env).tick()),
      localModel: null,
      providerKeyHosts: parseProviderKeyHosts(env.BD_PROVIDER_KEYS),
      workersAi: env.AI !== undefined,
    });
  }
  signIn(attempt: DeskSignInAttempt): Promise<DeskSignInResult> {
    return this.actions().signIn(attempt);
  }
  signOut(editor: DeskEditor): Promise<void> {
    return this.actions().signOut(editor);
  }
  pausedUntil(): Promise<number | null> {
    return this.actions().pausedUntil();
  }
  setSourceGroup(editor: DeskEditor, change: SourceGroupChange): Promise<SourceGroupResult> {
    return this.actions().setSourceGroup(editor, change);
  }
  settings(): Promise<DeskSettingsView> {
    return this.actions().settings();
  }
  changeSettings(
    editor: DeskEditor,
    patch: Record<string, unknown>,
    version: string,
  ): Promise<DeskSettingsResult> {
    return this.actions().changeSettings(editor, patch, version);
  }
  mergeTopics(editor: DeskEditor, change: TopicMerge): Promise<TopicEditResult> {
    return this.actions().mergeTopics(editor, change);
  }
  splitTopic(editor: DeskEditor, change: TopicSplit): Promise<TopicEditResult> {
    return this.actions().splitTopic(editor, change);
  }
  renameTopic(editor: DeskEditor, change: TopicRename): Promise<TopicEditResult> {
    return this.actions().renameTopic(editor, change);
  }
  reassignEcho(editor: DeskEditor, change: EchoReassign): Promise<TopicEditResult> {
    return this.actions().reassignEcho(editor, change);
  }
  restoreEchoes(editor: DeskEditor, change: EchoRestore): Promise<TopicEditResult> {
    return this.actions().restoreEchoes(editor, change);
  }
  setTopicImage(editor: DeskEditor, change: TopicImage): Promise<TopicEditResult> {
    return this.actions().setTopicImage(editor, change);
  }
  withdrawSummary(editor: DeskEditor, fix: SummaryFix): Promise<SummaryFixResult> {
    return this.actions().withdrawSummary(editor, fix);
  }
  correctSummary(editor: DeskEditor, fix: SummaryFix): Promise<SummaryFixResult> {
    return this.actions().correctSummary(editor, fix);
  }
  sourceGroups(): Promise<DeskSourceGroup[]> {
    return this.actions().sourceGroups();
  }
  findTopics(query: string): Promise<DeskTopic[]> {
    return this.actions().findTopics(query);
  }
  echoChecks(): Promise<DeskEchoChecks> {
    return this.actions().echoChecks();
  }
  findDeletable(choice: DeskDeleteChoice): Promise<DeskDeletableList> {
    return this.actions().findDeletable(choice);
  }
  deleteTopics(editor: DeskEditor, choice: DeskDeleteChoice): Promise<DeskDeleteResult> {
    return this.actions().deleteTopics(editor, choice);
  }
  summaries(): Promise<DeskSummary[]> {
    return this.actions().summaries();
  }
  scans(): Promise<DeskScan[]> {
    return this.actions().scans();
  }
  retrySlot(editor: DeskEditor, slot: string): Promise<DeskRetryResult> {
    return this.actions().retrySlot(editor, slot);
  }
  setup(): Promise<DeskSetup> {
    return this.actions().setup();
  }
  setupSummaries(editor: DeskEditor, choice: DeskSummariesChoice): Promise<DeskSummariesResult> {
    return this.actions().setupSummaries(editor, choice);
  }
  useDefaultChains(editor: DeskEditor, version: string): Promise<DeskSettingsResult> {
    return this.actions().useDefaultChains(editor, version);
  }
  setupName(editor: DeskEditor, name: string): Promise<DeskNameResult> {
    return this.actions().setupName(editor, name);
  }
  setupSources(editor: DeskEditor, enabled: readonly string[]): Promise<{ kind: "ok" }> {
    return this.actions().setupSources(editor, enabled);
  }
  startScan(editor: DeskEditor): Promise<DeskScanStart> {
    return this.actions().startScan(editor);
  }
  private mail(): DeskMail {
    const env = this.env;
    return createDeskMail({
      mail: mailDeps(env) ?? null,
      contentDb: d1Database(env.DB),
      clock: { now: () => Date.now() },
      ...(env.SITE ? { site: env.SITE } : {}),
      secret: stringVars(env as unknown as Record<string, unknown>),
      fetch,
      background: (work) => this.ctx.waitUntil(work),
    });
  }
  mailView(): Promise<DeskMailView> {
    return this.mail().mailView();
  }
  mailPreviewEdition(lang: string): Promise<string | null> {
    return this.mail().mailPreviewEdition(lang);
  }
  mailPreviewDraft(draft: DeskMailDraft, lang: string): Promise<string> {
    return this.mail().mailPreviewDraft(draft, lang);
  }
  mailTestEdition(editor: DeskEditor, to: string, lang: string): Promise<DeskMailResult> {
    return this.mail().mailTestEdition(editor, to, lang);
  }
  mailTestDraft(editor: DeskEditor, draft: DeskMailDraft, to: string): Promise<DeskMailResult> {
    return this.mail().mailTestDraft(editor, draft, to);
  }
  mailHold(editor: DeskEditor): Promise<DeskMailResult> {
    return this.mail().mailHold(editor);
  }
  mailRelease(editor: DeskEditor): Promise<DeskMailResult> {
    return this.mail().mailRelease(editor);
  }
  mailSend(editor: DeskEditor, draft: DeskMailDraft): Promise<DeskMailResult> {
    return this.mail().mailSend(editor, draft);
  }
  mailAdd(editor: DeskEditor, add: DeskMailAdd): Promise<DeskMailAddResult> {
    return this.mail().mailAdd(editor, add);
  }
  mailSaveDelivery(
    editor: DeskEditor,
    patch: Record<string, unknown>,
    version: string,
  ): Promise<DeskSettingsResult> {
    return this.mail().mailSaveDelivery(editor, patch, version);
  }
  mailCheckDomain(editor: DeskEditor): Promise<DeskDomainCheck> {
    return this.mail().mailCheckDomain(editor);
  }
  mailFind(editor: DeskEditor, email: string): Promise<DeskMailPerson | null> {
    return this.mail().mailFind(editor, email);
  }
  mailExportPerson(editor: DeskEditor, id: string): Promise<DeskMailFile | null> {
    return this.mail().mailExportPerson(editor, id);
  }
  mailDelete(editor: DeskEditor, id: string): Promise<{ kind: "deleted" | "missing" }> {
    return this.mail().mailDelete(editor, id);
  }
  mailResume(
    editor: DeskEditor,
    id: string,
  ): Promise<{ kind: "resumed" | "not_paused" | "missing" }> {
    return this.mail().mailResume(editor, id);
  }
  mailExportList(editor: DeskEditor): Promise<DeskMailFile> {
    return this.mail().mailExportList(editor);
  }
}

export class SubscriptionsEntrypoint extends WorkerEntrypoint<Env> implements Subscriptions {
  subscribe(request: SubscribeRequest): Promise<SubscribeResult> {
    return subscriptionFlow(this.env, this.ctx).subscribe(request);
  }
  confirm(token: string): Promise<ConfirmResult> {
    return subscriptionFlow(this.env, this.ctx).confirm(token);
  }
  confirmAgain(token: string): Promise<{ kind: "sent"; address: string } | { kind: "invalid" }> {
    return subscriptionFlow(this.env, this.ctx).confirmAgain(token);
  }
  weekly(token: string, from: "link" | "button"): Promise<SubscriptionResult> {
    return subscriptionFlow(this.env, this.ctx).weekly(token, from);
  }
  daily(token: string, from: "link" | "button"): Promise<SubscriptionResult> {
    return subscriptionFlow(this.env, this.ctx).daily(token, from);
  }
  save(token: string, choice: SubscriptionChoice): Promise<SubscriptionResult> {
    return subscriptionFlow(this.env, this.ctx).save(token, choice);
  }
  view(token: string): Promise<SubscriptionResult> {
    return subscriptionFlow(this.env, this.ctx).view(token);
  }
  follow(token: string, slug: string): Promise<SubscriptionResult> {
    return subscriptionFlow(this.env, this.ctx).follow(token, slug);
  }
  undo(token: string): Promise<SubscriptionResult> {
    return subscriptionFlow(this.env, this.ctx).undo(token);
  }
  unsubscribe(token: string): Promise<SubscriptionResult> {
    return subscriptionFlow(this.env, this.ctx).unsubscribe(token);
  }
}

const isolateLimit = createSubscribeLimit(() => Date.now());

function subscribeLimit(env: Env): SubscribeLimit {
  return {
    async take(client, limit) {
      if (env.SUBSCRIBE_LIMITER) {
        const edge = await env.SUBSCRIBE_LIMITER.limit({ key: `subscribe ${client}` }).catch(
          () => ({ success: true }),
        );
        if (!edge.success) return false;
      }
      return isolateLimit.take(client, limit);
    },
  };
}

function subscriptionFlow(env: Env, ctx: ExecutionContext): Subscriptions {
  const secret = env.SUBSCRIBE_SECRET;
  if (!env.PRIVATE_DB || !secret) return CLOSED;
  const content = drizzleOver(d1Database(env.DB));
  const now = () => Date.now();
  const transport = transportOf(env);
  const flow = createSubscriptions({
    db: d1Database(env.PRIVATE_DB),
    settings: () => peekSettings(content),
    clock: { now },
    secret,
    mailOn: (s) => s.mailFromAddress !== "" && transport(s) !== null,
    sendConfirm: async (reader) => {
      await sendConfirmMail(reader, await peekSettings(content), now(), {
        transport,
        secret,
        origin: originOf(env),
      });
    },
    background: (work) => ctx.waitUntil(work),
    limit: subscribeLimit(env),
    contentDb: d1Database(env.DB),
  });
  return {
    subscribe: (r) => flow.subscribe(r),
    confirm: (t) => flow.confirm(t),
    confirmAgain: (t) => flow.confirmAgain(t),
    weekly: (t, f) => flow.weekly(t, f),
    daily: (t, f) => flow.daily(t, f),
    save: (t, c) => flow.save(t, c),
    view: (t) => flow.view(t),
    follow: (t, slug) => flow.follow(t, slug),
    undo: (t) => flow.undo(t),
    unsubscribe: (t) => flow.unsubscribe(t),
  };
}

const CLOSED: Subscriptions = {
  subscribe: async () => ({ kind: "refused" }),
  confirm: async () => ({ kind: "invalid" }),
  confirmAgain: async () => ({ kind: "invalid" }),
  weekly: async () => ({ kind: "invalid" }),
  daily: async () => ({ kind: "invalid" }),
  save: async () => ({ kind: "invalid" }),
  view: async () => ({ kind: "invalid" }),
  follow: async () => ({ kind: "invalid" }),
  undo: async () => ({ kind: "invalid" }),
  unsubscribe: async () => ({ kind: "invalid" }),
};

export class MailEntrypoint extends WorkerEntrypoint<Env> {
  confirmEmail(input: ConfirmInput): Promise<Rendered> {
    return confirmEmail(input);
  }

  async morningEmail(input: MorningInput): Promise<Rendered> {
    const db = drizzleOver(d1Database(this.env.DB));
    const settings = await peekSettings(db);
    return morningEmail({ ...input, risingPercent24h: settings.risingPercent24h });
  }

  weeklyEmail(input: WeeklyInput): Promise<Rendered> {
    return weeklyEmail(input);
  }
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return pipeline(env).fetch(request);
  },
  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(pipeline(env).tick());
  },
} satisfies ExportedHandler<Env>;
