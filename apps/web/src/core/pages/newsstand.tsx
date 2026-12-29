/** @jsxImportSource dicranum */
/**
 * The addresses of the runs, and the run before and after one.
 *
 * Each run has its own address, `/edition/<slot>`, the newest too; `/` is
 * always the latest. A link shows its run for as long as the run's day is
 * among the last `editionDays` days (the setting, 7 by default, today
 * included); after that it is a 404, as an older run is no edition (ADR 0015).
 */
import type { EditionList, ReadQueries } from "@bd/contracts";
import type { Translate } from "../strings/index.ts";
import { type LocalTime, localTime } from "./strip.tsx";

export type Run = EditionList["slots"][number];

/** The front page of one run. */
export const editionPath = (slot: string) => `/edition/${slot}`;

const printed = (list: EditionList): Run[] => list.slots.filter((s) => s.status === "printed");

/**
 * The finished runs right before and after `slot` (the dateline's steps;
 * owner's prototype, 2026-12-28): its day's, and across midnight the
 * nearest day that has any, among the days the site offers.
 */
export async function neighbours(
  queries: Pick<ReadQueries, "editionList">,
  slot: string,
  day: string,
): Promise<{ previous?: Run; next?: Run; day?: Run[] }> {
  const list = await queries.editionList({ day });
  if (list === null) return {};
  const runs = printed(list);
  const at = runs.findIndex((run) => run.slot === slot);
  if (at === -1) return {};
  const across = async (later: boolean): Promise<Run | undefined> => {
    // `days` is newest first.
    const days = list.days.filter((d) => d.exists && (later ? d.day > day : d.day < day));
    const near = later ? days.at(-1) : days[0];
    if (near === undefined) return undefined;
    const other = await queries.editionList({ day: near.day });
    return other === null ? undefined : printed(other).at(later ? 0 : -1);
  };
  const previous = runs[at - 1] ?? (await across(false));
  const next = runs[at + 1] ?? (await across(true));
  return {
    ...(previous === undefined ? {} : { previous }),
    ...(next === undefined ? {} : { next }),
    // The day's finished runs, for the dateline's menu.
    day: runs,
  };
}

/** A calendar day, "Nov 19". */
function dayName(day: Pick<LocalTime, "month" | "day">, t: Translate): string {
  return t("newsstand.day", { month: t(`month.short.${day.month}`), day: day.day });
}

/** The run's calendar day in the site's time zone, "Nov 19". */
export function editionDay(startsAt: string, timeZone: string, t: Translate): string {
  return dayName(localTime(new Date(startsAt), timeZone), t);
}
