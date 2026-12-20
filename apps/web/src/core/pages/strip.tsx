/** @jsxImportSource preact */
/**
 * Every public page's tools in the masthead's row: the language menu, the
 * theme switch and the search entry. The edition's tag, day and wave count
 * stood in that row too (2026-12-19, and above it as the date strip of
 * #109 before); the owner took them off the header on 2026-12-20, as the
 * front page's lead already names the edition.
 *
 * `Intl` gives only the local date and time as numbers (`localTime`). The
 * names of months and weekdays and a date's form come from the string
 * tables: how a runtime's ICU data writes a full date differs between Bun
 * builds and runtimes.
 */
import type { Edition, SiteMeta } from "@bd/contracts";
import { SearchEntry, ThemeSwitch } from "@bd/ui/primitives";
import type { VNode } from "preact";
import { pathIn } from "../languages.ts";
import type { RouteContext } from "../routes.ts";
import { translator } from "../strings/index.ts";

type Month = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface LocalTime {
  year: number;
  month: Month;
  day: number;
  hour: number;
  minute: number;
}

const formats = new Map<string, Intl.DateTimeFormat>();

/** One format per time zone: a chart asks for the local time of hundreds of points. */
function format(timeZone: string): Intl.DateTimeFormat {
  const made = formats.get(timeZone);
  if (made !== undefined) return made;
  const next = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    hourCycle: "h23",
  });
  formats.set(timeZone, next);
  return next;
}

/** `at`'s local date and time in `timeZone`, as numbers. */
export function localTime(at: Date, timeZone: string): LocalTime {
  const parts = format(timeZone).formatToParts(at);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: part("year"),
    month: part("month") as Month,
    day: part("day"),
    hour: part("hour"),
    minute: part("minute"),
  };
}

/** The day's number in its year: January 1 is 1. */
export function dayOfYear(d: Pick<LocalTime, "year" | "month" | "day">): number {
  return (Date.UTC(d.year, d.month - 1, d.day) - Date.UTC(d.year, 0, 0)) / 86_400_000;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** `HH:MM`, the local clock time a strip shows. */
export const clockOf = (local: Pick<LocalTime, "hour" | "minute">) =>
  `${pad(local.hour)}:${pad(local.minute)}`;

/** A page's tools in the masthead's row: the language menu, the theme switch and the search entry. */
export interface PageStrip {
  tools: VNode;
}

export function pageStrip(
  ctx: Pick<RouteContext, "lang">,
  meta: Pick<SiteMeta, "languages" | "defaultLanguage">,
  /** The page's edition; the header no longer shows it (owner, 2026-12-20). */
  _edition: Pick<Edition, "startsAt"> | null,
  menu: VNode | null,
): PageStrip {
  const t = translator(ctx.lang);
  return {
    tools: (
      <>
        {menu}
        <ThemeSwitch toDark={t("theme.toDark")} toLight={t("theme.toLight")} />
        <SearchEntry href={pathIn("/search", ctx.lang, meta)} label={t("search.name")} />
      </>
    ),
  };
}
