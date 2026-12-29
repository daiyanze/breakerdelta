import type { Settings } from "@bd/contracts";
import { drizzleOver } from "@bd/db";
import type { Database, MailTransport } from "@bd/ports";
import { alertMails } from "@bd/private-db";
import { inArray } from "drizzle-orm";
import type { Alert } from "../alerts.ts";

export function alertKey(alert: Alert): string {
  switch (alert.kind) {
    case "no-run":
      return `no-run:${alert.lastSlot}`;
    case "run-failed":
      return `run-failed:${alert.slot}`;
    case "queue-silent":
      return `queue-silent:${alert.promptVersion ?? "none"}:${alert.lastPollAt ?? "never"}`;
    case "queue-misses":
      return `queue-misses:${alert.day}`;
  }
}

function line(alert: Alert): string {
  const at = (ms: number) => new Date(ms).toISOString().replace(".000", "");
  switch (alert.kind) {
    case "no-run":
      return `No run since ${at(alert.lastStartedAt)} (last run ${alert.lastSlot}).`;
    case "run-failed":
      return `Run ${alert.slot} failed${alert.step ? ` at step ${alert.step}` : ""}.`;
    case "queue-silent":
      return alert.lastPollAt === null
        ? "The job queue is on, but the runner (bun run jobs) has never polled with the current prompt version."
        : `The job queue's runner (bun run jobs) has not polled since ${at(alert.lastPollAt)}.`;
    case "queue-misses":
      return `${alert.missed} of the ${alert.ended} summarize jobs that ended in the last day were failed, rejected or expired.`;
  }
}

export interface AlertMailDeps {
  privateDb: Database;
  transport: MailTransport;
  to: string;
  from: { email: string; name: string };
  siteName: string;
  now: number;
}

export async function mailAlerts(found: readonly Alert[], deps: AlertMailDeps): Promise<number> {
  const db = drizzleOver(deps.privateDb);
  const byKey = new Map(found.map((a) => [alertKey(a), a]));
  if (byKey.size === 0) return 0;
  const done = await db
    .select({ key: alertMails.key })
    .from(alertMails)
    .where(inArray(alertMails.key, [...byKey.keys()]));
  for (const { key } of done) byKey.delete(key);
  if (byKey.size === 0) return 0;

  const fresh = [...byKey.values()];
  const kinds = [...new Set(fresh.map((a) => a.kind))].join(", ");
  const text = `${fresh.map(line).join("\n")}\n\nThe run report (/__report) lists every open alert.\n`;
  const html = `<p>${fresh.map((a) => escapeHtml(line(a))).join("<br>")}</p><p>The run report (/__report) lists every open alert.</p>`;
  let outcome: Awaited<ReturnType<MailTransport["send"]>>;
  try {
    outcome = await deps.transport.send({
      from: deps.from,
      to: deps.to,
      subject: `[${deps.siteName}] Alert: ${kinds}`,
      text,
      html,
      headers: {},
    });
  } finally {
    await deps.transport.close();
  }
  if (outcome.kind !== "sent") return 0;
  await db
    .insert(alertMails)
    .values([...byKey].map(([key, a]) => ({ key, kind: a.kind, sentAt: deps.now })))
    .onConflictDoNothing();
  return fresh.length;
}

export interface OwnerMailDeps {
  privateDb: Database;
  transport: (settings: Settings) => MailTransport | null;
  to: string | undefined;
  settings: Pick<Settings, "mailDelivery" | "mailFromAddress" | "mailFromName" | "siteName">;
  now: number;
  warn: (message: string) => void;
}

export async function notifyOwner(found: readonly Alert[], deps: OwnerMailDeps): Promise<number> {
  const { settings } = deps;
  if (found.length === 0 || !deps.to) return 0;
  if (settings.mailDelivery === "off" || settings.mailFromAddress === "") return 0;
  try {
    const transport = deps.transport(settings as Settings);
    if (transport === null) return 0;
    return await mailAlerts(found, {
      privateDb: deps.privateDb,
      transport,
      to: deps.to,
      from: { email: settings.mailFromAddress, name: settings.mailFromName || settings.siteName },
      siteName: settings.siteName,
      now: deps.now,
    });
  } catch {
    deps.warn("alert mail: could not send or record the alerts; trying again at the next tick");
    return 0;
  }
}

function escapeHtml(s: string): string {
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
