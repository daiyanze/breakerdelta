import { Database as SQLite } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { drizzleOver } from "@bd/db";
import { CONTENT_FILE, sqliteDatabase } from "@bd/db/bun";
import type { DeskActions, DeskMail, SiteCache, Subscriptions } from "@bd/ports";
import { createPipeline, type Pipeline, pipelineConfig } from "../core/app.ts";
import { createDeskActions } from "../core/desk.ts";
import { fixtureFetch } from "../core/fixture-sources.ts";
import { sendConfirmMail } from "../core/mail/confirm.ts";
import { createDeskMail } from "../core/mail/desk.ts";
import type { MailDeps } from "../core/mail/step.ts";
import { transportFor } from "../core/mail/transport.ts";
import { parseProviderKeyHosts } from "../core/model.ts";
import { peekSettings } from "../core/settings.ts";
import { createSubscriptions, newSubscribeSecret } from "../core/subscribe/subscriptions.ts";
import { directoryBlobs } from "./blobs.ts";
import { blobsDir } from "./cards.ts";
import { FIXTURE_FILES } from "./fixtures.ts";
import { ensureKey, localKeys } from "./keys.ts";
import { migrate } from "./migrate.ts";
import { PRIVATE_MIGRATIONS } from "./migrations.ts";
import { nodeTcpConnect } from "./tcp.ts";

export const LOCAL_SERVE_OPTIONS = { idleTimeout: 0 } as const;

export const PRIVATE_FILE = "private.sqlite";

export const SUBSCRIBE_SECRET = "SUBSCRIBE_SECRET";

export interface LocalPipelineOptions {
  dataDir: string;
  port: number;
  hostname?: string;
  tickSeconds: number;
  siteOrigin?: string;
  vars: Record<string, string | undefined>;
  secret?: (name: string) => string | undefined;
  localModel?: { baseUrl: string; model: string } | null;
  sources?: "live" | "fixtures";
  site?: SiteCache;
  log?: (line: string) => void;
}

export function readFixture(file: string): string | null {
  return FIXTURE_FILES[file] ?? null;
}

export interface LocalPipeline {
  url: string;
  pipeline: Pipeline;
  desk: DeskActions;
  deskMail: DeskMail;
  subscriptions: Subscriptions;
  recipients(edition: "morning" | "weekly"): Promise<string[]>;
  idle(): Promise<void>;
  stop(): Promise<void>;
}

export function startPipeline(options: LocalPipelineOptions): LocalPipeline {
  const log = options.log ?? ((line: string) => console.log(line));
  mkdirSync(options.dataDir, { recursive: true });
  const sqlite = new SQLite(join(options.dataDir, CONTENT_FILE), { create: true });
  sqlite.exec("PRAGMA journal_mode = WAL");
  sqlite.exec("PRAGMA busy_timeout = 5000");
  const ran = migrate(sqlite);
  if (ran.length > 0) log(`[pipeline] applied migrations: ${ran.join(", ")}`);
  if (options.vars.BD_SETUP === "skip") {
    sqlite
      .query(
        "INSERT OR IGNORE INTO setup_steps (step, choice, editor, at) VALUES ('finished', NULL, 'skip', ?)",
      )
      .run(Date.now());
  }

  const privateSqlite = new SQLite(join(options.dataDir, PRIVATE_FILE), { create: true });
  privateSqlite.exec("PRAGMA journal_mode = WAL");
  privateSqlite.exec("PRAGMA busy_timeout = 5000");
  const ranPrivate = migrate(privateSqlite, PRIVATE_MIGRATIONS);
  if (ranPrivate.length > 0) log(`[pipeline] applied private migrations: ${ranPrivate.join(", ")}`);

  const clock = { now: () => Date.now() };
  const keys = localKeys(options.dataDir);
  const content = drizzleOver(sqliteDatabase(sqlite));
  const secret = options.secret ?? keys.read;
  const subscribeSecret = ensureKey(options.dataDir, SUBSCRIBE_SECRET, newSubscribeSecret);
  const siteOrigin = (options.siteOrigin ?? "http://localhost:8788").replace(/\/+$/, "");
  const subscriptions = createSubscriptions({
    db: sqliteDatabase(privateSqlite),
    contentDb: sqliteDatabase(sqlite),
    settings: () => peekSettings(content),
    clock,
    secret: subscribeSecret,
    mailOn: (s) =>
      s.mailFromAddress !== "" && transportFor(s, { secret, connect: nodeTcpConnect }) !== null,
    sendConfirm: async (reader) => {
      await sendConfirmMail(reader, await peekSettings(content), clock.now(), {
        transport: (settings) => transportFor(settings, { secret, connect: nodeTcpConnect }),
        secret: subscribeSecret,
        origin: siteOrigin,
      });
    },
  });
  const mail: MailDeps = {
    privateDb: sqliteDatabase(privateSqlite),
    contentDb: sqliteDatabase(sqlite),
    transport: (settings) => transportFor(settings, { secret, connect: nodeTcpConnect }),
    secret: subscribeSecret,
    origin: (options.siteOrigin ?? "http://localhost:8788").replace(/\/+$/, ""),
    writerOutsideSettings: (options.vars.MODEL_DRIVER ?? "") !== "",
  };
  const background = new Set<Promise<unknown>>();
  const pipeline = createPipeline(
    {
      db: sqliteDatabase(sqlite),
      clock,
      blobs: directoryBlobs(blobsDir(options.dataDir)),
      ...(options.site ? { site: options.site } : {}),
      ...(options.sources === "fixtures" ? { fetch: fixtureFetch(readFixture, clock.now) } : {}),
      secret,
      mail,
    },
    pipelineConfig({
      PROBE_TOKEN: options.vars.PROBE_TOKEN,
      REPORT_TOKEN: options.vars.REPORT_TOKEN,
      BD_JOBS_TOKEN: options.vars.BD_JOBS_TOKEN,
      MODEL_DRIVER: options.vars.MODEL_DRIVER,
      BD_PROVIDER_KEYS: options.vars.BD_PROVIDER_KEYS,
      BD_SETUP: options.vars.BD_SETUP,
    }),
  );

  const server = Bun.serve({
    ...LOCAL_SERVE_OPTIONS,
    port: options.port,
    hostname: options.hostname ?? "127.0.0.1",
    fetch: (request) => pipeline.fetch(request),
  });

  let current: Promise<void> | null = null;
  let again = false;
  const tick = (asked = false) => {
    if (current) {
      if (asked) again = true;
      return;
    }
    current = (async () => {
      try {
        do {
          again = false;
          try {
            log(`[pipeline] tick ${JSON.stringify(await pipeline.tick())}`);
          } catch (err) {
            log(`[pipeline] tick failed: ${err instanceof Error ? err.message : String(err)}`);
          }
        } while (again);
      } finally {
        current = null;
      }
    })();
  };
  tick();
  const timer = setInterval(() => tick(), options.tickSeconds * 1000);

  return {
    url: `http://${server.hostname}:${server.port}`,
    pipeline,
    desk: createDeskActions(
      sqliteDatabase(sqlite),
      clock,
      options.site,
      {
        keys: keys.store,
        secret,
        modelFetch: fetch,
        startRun: tick,
        localModel: options.localModel ?? null,
        providerKeyHosts: parseProviderKeyHosts(options.vars.BD_PROVIDER_KEYS),
      },
      { start: () => tick(true) },
    ),
    deskMail: createDeskMail({
      mail,
      contentDb: sqliteDatabase(sqlite),
      clock,
      ...(options.site ? { site: options.site } : {}),
      secret,
      fetch,
      background: (work) => {
        const kept = work.finally(() => background.delete(kept));
        background.add(kept);
      },
    }),
    subscriptions: {
      subscribe: (request) => subscriptions.subscribe(request),
      confirm: (token) => subscriptions.confirm(token),
      confirmAgain: (token) => subscriptions.confirmAgain(token),
      weekly: (token, from) => subscriptions.weekly(token, from),
      daily: (token, from) => subscriptions.daily(token, from),
      save: (token, choice) => subscriptions.save(token, choice),
      view: (token) => subscriptions.view(token),
      follow: (token, slug) => subscriptions.follow(token, slug),
      undo: (token) => subscriptions.undo(token),
      unsubscribe: (token) => subscriptions.unsubscribe(token),
    },
    recipients: (edition) => subscriptions.recipients(edition),
    async idle() {
      await current;
    },
    async stop() {
      clearInterval(timer);
      await current;
      await Promise.allSettled([...background]);
      await server.stop();
      sqlite.close();
      privateSqlite.close();
    },
  };
}
