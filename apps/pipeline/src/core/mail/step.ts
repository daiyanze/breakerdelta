import type { Language, Settings } from "@bd/contracts";
import { LanguageSchema } from "@bd/contracts";
import { drizzleOver } from "@bd/db";
import type { Database, MailTransport } from "@bd/ports";
import { createDatabaseReadQueries } from "@bd/queries";
import { sql } from "drizzle-orm";
import { makeSubscriberToken } from "../confirm-link.ts";
import {
  type AddedBy,
  type AlertLine,
  alertEmail,
  monthlyEmail,
  morningEmail,
  type WrittenContent,
  weeklyEmail,
  writtenEmail,
} from "../mail.ts";
import type { Step, StepContext } from "../runner.ts";
import { readSettings } from "../settings.ts";
import { alertItemsFor, collectAlerts, queueAlerts } from "./alerts.ts";
import { morningDigest } from "./digest.ts";
import {
  type DrainResult,
  drain,
  type EditionKind,
  editionDecided,
  holdEmptyEdition,
  holdEmptyMonth,
  monthlyDecided,
  type QueuedReader,
  type QueuedSend,
  queueEdition,
  queueMonthly,
} from "./queue.ts";

export interface MailDeps {
  privateDb: Database;
  contentDb: Database;
  transport: (settings: Settings) => MailTransport | null;
  secret: string;
  origin: string;
  writerOutsideSettings: boolean;
}

export type MailStepResult =
  | { skipped: "off" | "not configured" }
  | ({ queued: Record<string, number>; held?: (EditionKind | "monthly")[] } & DrainResult);

async function renderEdition(
  kind: EditionKind | "monthly",
  input: {
    lang: Language;
    settings: Settings;
    origin: string;
    queries: ReturnType<typeof createDatabaseReadQueries>;
    now: number;
    links: (path: string) => Promise<string>;
    addedBy?: AddedBy;
    editionKey?: string | null;
    contentDb?: Database;
  },
) {
  const { lang, settings, origin, queries, now, links } = input;
  const base = {
    lang,
    siteName: settings.siteName,
    origin,
    unsubscribeHref: await links("/unsubscribe"),
    followHref: followLinks(await links(FOLLOW_PATH)),
    manageHref: await links("/subscription"),
    ...(input.addedBy ? { addedBy: input.addedBy } : {}),
  };
  if (kind === "monthly") {
    if (!input.editionKey) throw new Error("a monthly send without its month");
    return monthlyEmail({
      ...base,
      queries,
      period: input.editionKey,
      waves: settings.weeklyMailWaves,
    });
  }
  return kind === "weekly"
    ? weeklyEmail({
        ...base,
        queries,
        now,
        dailyHref: await links("/subscription/daily"),
        waves: settings.weeklyMailWaves,
      })
    : morningEmail({
        ...base,
        queries,
        now,
        weeklyHref: await links("/subscription/weekly"),
        risingPercent24h: settings.risingPercent24h,
        carried:
          input.contentDb && input.editionKey
            ? await morningDigest(input.contentDb, settings, input.editionKey, now)
            : null,
      });
}

export function localClock(
  ms: number,
  timeZone: string,
): { hhmm: string; weekday: number; day: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
  }).formatToParts(ms);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    hhmm: `${get("hour")}:${get("minute")}`,
    weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday")),
    day: `${get("year")}-${get("month")}-${get("day")}`,
  };
}

export function previousMonth(day: string): string {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  return month === 1
    ? `${year - 1}-12`
    : `${String(year).padStart(4, "0")}-${String(month - 1).padStart(2, "0")}`;
}

export function dueEditions(
  now: number,
  settings: Pick<Settings, "timeZone" | "mailSendTime"> & Partial<Pick<Settings, "mailWeeklyDay">>,
): { kind: EditionKind | "monthly"; key: string }[] {
  const { hhmm, weekday, day } = localClock(now, settings.timeZone);
  if (hhmm < settings.mailSendTime) return [];
  const due: { kind: EditionKind | "monthly"; key: string }[] = [{ kind: "morning", key: day }];
  if (weekday === (settings.mailWeeklyDay ?? 1)) due.push({ kind: "weekly", key: day });
  if (day.endsWith("-01")) due.push({ kind: "monthly", key: previousMonth(day) });
  return due;
}

const language = (lang: string): Language => LanguageSchema.catch("en").parse(lang);

export async function readerLink(
  deps: Pick<MailDeps, "origin" | "secret">,
  path: string,
  reader: { id: string; tokenKey: string },
): Promise<string> {
  return `${deps.origin}${path}?token=${encodeURIComponent(
    await makeSubscriberToken(deps.secret, reader.id, reader.tokenKey),
  )}`;
}

export const FOLLOW_PATH = "/subscription/follow";

export function followLinks(readerFollow: string): (slug: string) => string {
  return (slug) => `${readerFollow}&topic=${encodeURIComponent(slug)}`;
}

async function alertLines(
  deps: Pick<MailDeps, "privateDb" | "contentDb">,
  sendId: string,
  subscriberId: string,
): Promise<AlertLine[]> {
  const items = await alertItemsFor(deps.privateDb, sendId, subscriberId);
  if (items.length === 0) return [];
  const ids = [...new Set(items.map((i) => i.topicId))];
  const content = drizzleOver(deps.contentDb);
  const rows = await content.values<[string, string, string | null]>(
    sql`SELECT id, slug, category FROM topics WHERE id IN (SELECT value FROM json_each(${JSON.stringify(ids)}))`,
  );
  const byId = new Map(rows.map((r) => [r[0], { slug: r[1], category: r[2] }]));
  return items.flatMap((i) => {
    const t = byId.get(i.topicId);
    return t
      ? [{ trigger: i.trigger as AlertLine["trigger"], slug: t.slug, category: t.category }]
      : [];
  });
}

export function mailHeaders(unsubscribeHref: string, settings: Settings): Record<string, string> {
  const headers: Record<string, string> = { "List-Unsubscribe": `<${unsubscribeHref}>` };
  if (unsubscribeHref.startsWith("https:")) {
    headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click";
  }
  if (settings.mailReplyTo !== "") headers["Reply-To"] = settings.mailReplyTo;
  return headers;
}

export async function drainQueue(
  deps: MailDeps,
  settings: Settings,
  now: () => number,
): Promise<DrainResult> {
  const queries = createDatabaseReadQueries({
    db: deps.contentDb,
    clock: { now },
    writerOutsideSettings: deps.writerOutsideSettings,
  });
  return drain(deps.privateDb, {
    transport: () => deps.transport(settings) as MailTransport,
    from: {
      email: settings.mailFromAddress,
      name: settings.mailFromName || settings.siteName,
    },
    settings,
    now,
    async render(reader: QueuedReader, send: QueuedSend) {
      const lang = language(reader.lang);
      const unsubscribeHref = await readerLink(deps, "/unsubscribe", reader);
      const addedBy: AddedBy | undefined =
        reader.first && reader.addedBy !== null
          ? { operator: reader.addedBy, at: now(), timeZone: settings.timeZone }
          : undefined;
      let mail: { subject: string; html: string; text: string };
      if (send.kind === "alert") {
        mail = await alertEmail({
          lang,
          siteName: settings.siteName,
          origin: deps.origin,
          unsubscribeHref,
          ...(addedBy ? { addedBy } : {}),
          queries,
          lines: await alertLines(deps, send.id, reader.id),
          followHref: followLinks(await readerLink(deps, FOLLOW_PATH, reader)),
          manageHref: await readerLink(deps, "/subscription", reader),
          perDay: settings.alertMailsPerDay,
        });
      } else if (send.kind === "weekly" || send.kind === "morning" || send.kind === "monthly") {
        mail = await renderEdition(send.kind, {
          lang,
          settings,
          origin: deps.origin,
          queries,
          now: now(),
          links: (path) => readerLink(deps, path, reader),
          ...(addedBy ? { addedBy } : {}),
          editionKey: send.editionKey,
          contentDb: deps.contentDb,
        });
      } else {
        if (send.content === null) throw new Error("a hand-written send without its words");
        mail = await writtenEmail({
          lang,
          siteName: settings.siteName,
          origin: deps.origin,
          unsubscribeHref,
          ...(addedBy ? { addedBy } : {}),
          content: JSON.parse(send.content) as WrittenContent,
        });
      }
      return {
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        headers: mailHeaders(unsubscribeHref, settings),
      };
    },
  });
}

export function mailStep(deps: MailDeps | null): Step {
  return {
    name: "mail",
    async run(ctx: StepContext): Promise<MailStepResult> {
      const now = ctx.now();
      const { settings } = await readSettings(ctx.db, now);
      if (deps === null || settings.mailDelivery === "off") return { skipped: "off" };
      const probe = settings.mailFromAddress === "" ? null : deps.transport(settings);
      if (probe === null) return { skipped: "not configured" };
      await probe.close();

      const queries = createDatabaseReadQueries({
        db: deps.contentDb,
        clock: { now: ctx.now },
        writerOutsideSettings: deps.writerOutsideSettings,
      });
      const edition = (
        kind: EditionKind | "monthly",
        key: string,
        lang: Language,
        links: (path: string) => Promise<string>,
      ) =>
        renderEdition(kind, {
          lang,
          settings,
          origin: deps.origin,
          queries,
          now,
          links,
          editionKey: key,
          contentDb: deps.contentDb,
        });

      const queued: Record<string, number> = {};
      const held: (EditionKind | "monthly")[] = [];
      for (const { kind, key } of dueEditions(now, settings)) {
        if (kind === "monthly") {
          if (!(await monthlyDecided(deps.privateDb, key))) {
            const probe = await edition(kind, key, "en", async (path) => `${deps.origin}${path}`);
            if (probe.empty) {
              await holdEmptyMonth(deps.privateDb, key, now);
              held.push(kind);
              continue;
            }
          }
          queued[kind] = (await queueMonthly(deps.privateDb, key, now)).queued;
          continue;
        }
        if (!(await editionDecided(deps.privateDb, kind, key))) {
          const probe = await edition(kind, key, "en", async (path) => `${deps.origin}${path}`);
          if (probe.empty) {
            await holdEmptyEdition(deps.privateDb, kind, key, now);
            held.push(kind);
            continue;
          }
        }
        queued[kind] = (await queueEdition(deps.privateDb, kind, key, now)).queued;
      }
      await collectAlerts(deps.privateDb, deps.contentDb, now);
      const alerts = await queueAlerts(deps.privateDb, settings, now);
      if (alerts.queued > 0) queued.alert = alerts.queued;
      const drained = await drainQueue(deps, settings, ctx.now);
      return { queued, ...(held.length > 0 ? { held } : {}), ...drained };
    },
  };
}
