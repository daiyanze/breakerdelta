import type { Settings } from "@bd/contracts";
import { slotId } from "@bd/core";
import { drizzleOver } from "@bd/db";
import { type DriverPrompts, driverPrompts, PROMPTS } from "@bd/judge";
import type { Blobs, Clock, Database, SiteCache } from "@bd/ports";
import { ADAPTERS } from "../sources/adapters/index.ts";
import { LAUNCH_GROUPS } from "../sources/launch-groups.ts";
import { probeAll } from "../sources/probe.ts";
import { PROBE_TARGETS } from "../sources/probe-targets.ts";
import { type Alert, alerts } from "./alerts.ts";
import { isReplay } from "./fixture-sources.ts";
import { backfillImages } from "./image-backfill.ts";
import { jobsApi } from "./jobs-api.ts";
import { notifyOwner } from "./mail/alert-mail.ts";
import type { MailDeps } from "./mail/step.ts";
import {
  type ModelDriverName,
  type ProviderKeyHosts,
  parseModelDriver,
  parseProviderKeyHosts,
  runModel,
  type SecretReader,
} from "./model.ts";
import { runReport } from "./report.ts";
import { pendingRetry, runRetry } from "./retry.ts";
import { runSlot, type Step } from "./runner.ts";
import { lastRun } from "./runs.ts";
import { peekSettings, readSettings } from "./settings.ts";
import { setupGate } from "./setup.ts";
import { runAllowance } from "./spend.ts";
import { buildSteps } from "./steps.ts";
import { bearerMatches } from "./token.ts";
import type { WorkersAi } from "./workers-ai.ts";

export interface PipelinePorts {
  db: Database;
  clock: Clock;
  blobs: Blobs;
  site?: SiteCache;
  fetch?: typeof fetch;
  modelFetch?: typeof fetch;
  workersAi?: WorkersAi;
  secret?: SecretReader;
  mail?: MailDeps;
  privateDb?: Database;
}

export const NO_SITE: SiteCache = { purge: async () => ({ purged: 0 }) };

export interface PipelineConfig {
  probeToken: string | null;
  reportToken: string | null;
  jobsToken?: string | null;
  model: ModelDriverName | null;
  prompts?: DriverPrompts;
  providerKeyHosts?: ProviderKeyHosts;
  awaitSetup?: boolean;
}

export function pipelineConfig(vars: {
  PROBE_TOKEN?: string | undefined;
  REPORT_TOKEN?: string | undefined;
  BD_JOBS_TOKEN?: string | undefined;
  MODEL_DRIVER?: string | undefined;
  BD_PROVIDER_KEYS?: string | undefined;
  BD_SETUP?: string | undefined;
}): PipelineConfig {
  return {
    ...(vars.BD_SETUP === "wait" ? { awaitSetup: true } : {}),
    probeToken: vars.PROBE_TOKEN ? vars.PROBE_TOKEN : null,
    reportToken: vars.REPORT_TOKEN ? vars.REPORT_TOKEN : null,
    jobsToken: vars.BD_JOBS_TOKEN ? vars.BD_JOBS_TOKEN : null,
    model: parseModelDriver(vars.MODEL_DRIVER),
    prompts: driverPrompts(PROMPTS),
    providerKeyHosts: parseProviderKeyHosts(vars.BD_PROVIDER_KEYS),
  };
}

export interface TickResult {
  slot: string;
  started: boolean;
  status?: "done" | "failed";
  resumed?: boolean;
  retried?: boolean;
  reason?: string;
}

export interface Pipeline {
  fetch(request: Request): Promise<Response>;
  tick(): Promise<TickResult>;
}

export function createPipeline(
  ports: PipelinePorts,
  config: PipelineConfig,
  steps?: readonly Step[],
): Pipeline {
  const db = drizzleOver(ports.db);
  const secret: SecretReader = ports.secret ?? (() => undefined);
  const stepsFor = async (settings: Settings, titlesOnly: boolean): Promise<readonly Step[]> => {
    if (steps) return steps;
    const model = modelFor(settings, await runAllowance(db, settings, ports.clock.now()));
    return buildSteps({
      blobs: ports.blobs,
      fetch: ports.fetch ?? fetch,
      replayedSources: isReplay(ports.fetch),
      model: titlesOnly ? { ...model, summarize: null, summarizeQueue: null } : model,
      site: ports.site ?? NO_SITE,
      groups: LAUNCH_GROUPS,
      adapters: ADAPTERS,
      mail: ports.mail ?? null,
      contentDb: ports.db,
      privateDb: ports.privateDb ?? ports.mail?.privateDb ?? null,
    });
  };
  function modelFor(settings: Settings, allowance: number | null) {
    return runModel(
      config.model,
      settings,
      secret,
      ports.modelFetch ?? fetch,
      config.prompts ?? null,
      config.providerKeyHosts ?? {},
      ports.workersAi ?? null,
      allowance,
    );
  }
  const notFound = () => new Response("not found", { status: 404 });

  async function mailOwner(found: Alert[]): Promise<void> {
    if (found.length === 0 || !ports.mail) return;
    const { settings } = await readSettings(db, ports.clock.now());
    await notifyOwner(found, {
      privateDb: ports.mail.privateDb,
      transport: ports.mail.transport,
      to: secret("ALERT_EMAIL"),
      settings,
      now: ports.clock.now(),
      warn: (message) => console.warn(message),
    });
  }

  async function purgeDone(slot: string): Promise<void> {
    try {
      await (ports.site ?? NO_SITE).purge({ slot: `${slot} done`, topicIds: [] });
    } catch (error) {
      console.warn(
        `[tick] purge after done failed: ${error instanceof Error ? error.name : "error"}`,
      );
    }
  }

  async function tick(): Promise<TickResult> {
    const now = () => ports.clock.now();
    const { settings } = await readSettings(db, now());
    const slot = slotId(now(), settings.runIntervalMinutes);
    const setup = await setupGate(ports.db, settings.summarizeProviders.length);
    if (config.awaitSetup === true && setup.hold) {
      return { slot, started: false, reason: "waiting for first-run setup" };
    }
    const options = {
      maxAttempts: settings.stepMaxAttempts,
      leaseMs: settings.runLeaseMinutes * 60_000,
      ...(ports.db.rowsWritten ? { rowsWritten: () => ports.db.rowsWritten?.() ?? 0 } : {}),
    };
    const retrying = await pendingRetry(db);
    if (retrying !== null) {
      const scan = {
        blobs: ports.blobs,
        fetch: ports.fetch ?? fetch,
        groups: LAUNCH_GROUPS,
        adapters: ADAPTERS,
      };
      const steps = await stepsFor(settings, setup.titlesOnly);
      const retry = await runRetry(db, now, retrying, scan, steps, options);
      if (retry.status === "refused") {
        return { slot: retrying, started: false, reason: "a retry of this slot is running" };
      }
      if (retry.status === "done") await purgeDone(retrying);
      return {
        slot: retrying,
        started: true,
        retried: true,
        status: retry.status,
        ...(retry.status === "failed"
          ? { reason: `step ${retry.step} failed: ${retry.error}` }
          : {}),
      };
    }
    const queueAlerts = {
      blobs: ports.blobs,
      promptVersion: config.prompts?.versions?.summarize ?? null,
      assignPromptVersion: config.prompts?.versions?.assign ?? null,
    };
    const before = await alerts(db, now(), settings, queueAlerts);
    const outcome = await runSlot(
      db,
      now,
      slot,
      await stepsFor(settings, setup.titlesOnly),
      options,
    );
    if (outcome.status === "done") await purgeDone(slot);
    await mailOwner([...before, ...(await alerts(db, now(), settings, queueAlerts))]);
    switch (outcome.status) {
      case "finished":
        return { slot, started: false, reason: "slot already ran" };
      case "busy":
        return { slot, started: false, reason: "slot is running" };
      case "done":
        return { slot, started: true, status: "done", resumed: outcome.resumed };
      case "failed":
        return {
          slot,
          started: true,
          status: "failed",
          resumed: outcome.resumed,
          reason: `step ${outcome.step} failed: ${outcome.error}`,
        };
    }
  }

  async function handle(request: Request): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/health") {
      return Response.json({ ok: true, lastRun: await lastRun(db) });
    }
    if (pathname === "/__report") {
      if (request.method !== "GET" || !(await bearerMatches(request, config.reportToken))) {
        return notFound();
      }
      return Response.json(
        await runReport(db, ports.clock.now(), await peekSettings(db), {
          blobs: ports.blobs,
          promptVersion: config.prompts?.versions?.summarize ?? null,
        }),
      );
    }
    if (pathname === "/__jobs" || pathname.startsWith("/__jobs/")) {
      if (!(await bearerMatches(request, config.jobsToken ?? null))) return notFound();
      return jobsApi(request, {
        db,
        blobs: ports.blobs,
        now: () => ports.clock.now(),
        settings: await peekSettings(db),
        promptVersion: config.prompts?.versions?.summarize ?? null,
        assignPromptVersion: config.prompts?.versions?.assign ?? null,
      });
    }
    if (pathname === "/__images") {
      if (request.method !== "POST" || !(await bearerMatches(request, config.probeToken))) {
        return notFound();
      }
      const params = new URL(request.url).searchParams;
      const number = (name: string) =>
        /^\d{1,6}$/.test(params.get(name) ?? "") ? Number(params.get(name)) : undefined;
      return Response.json(
        await backfillImages(db, {
          fetch: ports.fetch ?? fetch,
          now: ports.clock.now(),
          from: number("from"),
          limit: number("limit"),
        }),
      );
    }
    if (pathname === "/__probe" || pathname === "/__tick") {
      if (!(await bearerMatches(request, config.probeToken))) return notFound();
      if (pathname === "/__tick") return Response.json(await tick());
      return Response.json(await probeAll(PROBE_TARGETS, ports.fetch ?? fetch));
    }
    return notFound();
  }

  return { fetch: handle, tick };
}
