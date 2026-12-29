/** @jsxImportSource dicranum */
import type { EditionList, ReadQueries } from "@bd/contracts";
import type { Translate } from "../strings/index.ts";
import { type LocalTime, localTime } from "./strip.tsx";

export type Run = EditionList["slots"][number];

export const editionPath = (slot: string) => `/edition/${slot}`;

const printed = (list: EditionList): Run[] => list.slots.filter((s) => s.status === "printed");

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
    day: runs,
  };
}

function dayName(day: Pick<LocalTime, "month" | "day">, t: Translate): string {
  return t("newsstand.day", { month: t(`month.short.${day.month}`), day: day.day });
}

export function editionDay(startsAt: string, timeZone: string, t: Translate): string {
  return dayName(localTime(new Date(startsAt), timeZone), t);
}
