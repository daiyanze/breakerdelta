import { drizzleOver } from "@bd/db";
import type { Database } from "@bd/ports";
import { subscribers } from "@bd/private-db";
import { and, eq, lte } from "drizzle-orm";
import type { Step } from "../runner.ts";
import { readSettings } from "../settings.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export interface ForgetOutput {
  unsubscribedDeleted: number;
  unconfirmedDeleted: number;
  skipped?: "not migrated";
}

export function forgetStep(privateDb: Database | null): Step {
  return {
    name: "forget",
    async run(ctx): Promise<ForgetOutput> {
      if (privateDb === null) return { unsubscribedDeleted: 0, unconfirmedDeleted: 0 };
      const table = await privateDb.first(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'subscribers'",
      );
      if (table === null) {
        return { unsubscribedDeleted: 0, unconfirmedDeleted: 0, skipped: "not migrated" };
      }
      const now = ctx.now();
      const { settings } = await readSettings(ctx.db, now);
      const p = drizzleOver(privateDb);
      const unsubscribed = await p
        .delete(subscribers)
        .where(
          and(
            eq(subscribers.status, "unsubscribed"),
            lte(subscribers.unsubscribedAt, now - settings.unsubscribedDeleteDays * DAY),
          ),
        )
        .returning({ id: subscribers.id });
      const unconfirmed = await p
        .delete(subscribers)
        .where(
          and(
            eq(subscribers.status, "pending"),
            lte(subscribers.addedAt, now - settings.pendingDeleteHours * HOUR),
          ),
        )
        .returning({ id: subscribers.id });
      await privateDb.run(
        "DELETE FROM follows WHERE subscriber_id NOT IN (SELECT id FROM subscribers)",
      );
      return {
        unsubscribedDeleted: unsubscribed.length,
        unconfirmedDeleted: unconfirmed.length,
      };
    },
  };
}
