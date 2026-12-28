/** @jsxImportSource dicra */
/**
 * Every public page's tools over the nameplate (the language menu, the
 * theme switch and the search entry) and the dateline under it: the
 * edition's time, the tear-off calendar with its day, and its wave count.
 * The edition stood in the one-row masthead until 2026-12-20; it is back
 * as the newspaper's dateline (owner, 2026-12-28).
 *
 * `Intl` gives only the local date and time as numbers (`localTime`). The
 * names of months and weekdays and a date's form come from the string
 * tables: how a runtime's ICU data writes a full date differs between Bun
 * builds and runtimes.
 */
import type { Edition, SiteMeta } from "@bd/contracts";
import type { LandingNameplateProps } from "@bd/ui/patterns";
import { SearchEntry, ThemeSwitch } from "@bd/ui/primitives";
import type { JSX } from "dicra/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext } from "../routes.ts";
import { LOCAL_NAMES, translator } from "../strings/index.ts";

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

/** A page's tools over the nameplate, and the dateline under it when the site has an edition. */
export interface PageStrip {
  tools: JSX.Element;
  dateline?: NonNullable<LandingNameplateProps["dateline"]>;
}

export function pageStrip(
  ctx: Pick<RouteContext, "lang">,
  meta: Pick<SiteMeta, "languages" | "defaultLanguage" | "timeZone">,
  /** The page's edition: the dateline's. None, no dateline. */
  edition: (Pick<Edition, "startsAt"> & Partial<Pick<Edition, "label" | "ranking">>) | null,
  menu: JSX.Element | null,
): PageStrip {
  const t = translator(ctx.lang);
  const local = edition === null ? null : localTime(new Date(edition.startsAt), meta.timeZone);
  const count = edition?.ranking?.length;
  return {
    ...(edition === null || local === null
      ? {}
      : {
          dateline: {
            // The site's name in the page's language (#147) opens the line, where it has one.
            edition: [
              LOCAL_NAMES[ctx.lang]?.text,
              edition.label === undefined ? undefined : t("bar.tag", { time: edition.label }),
            ]
              .filter((part) => part !== undefined)
              .join(" "),
            month: t(`month.short.${local.month}`),
            day: String(local.day),
            date: t("bar.date", {
              weekday: t(
                `weekday.${new Date(Date.UTC(local.year, local.month - 1, local.day)).getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6}`,
              ),
              month: t(`month.short.${local.month}`),
              day: local.day,
            }),
            dateTime: `${local.year}-${pad(local.month)}-${pad(local.day)}`,
            note:
              count === undefined
                ? ""
                : count === 0
                  ? t("strip.count.zero")
                  : t(count === 1 ? "strip.count.one" : "strip.count.other", { count }),
          },
        }),
    tools: (
      <>
        {menu}
        <ThemeSwitch toDark={t("theme.toDark")} toLight={t("theme.toLight")} />
        <SearchEntry href={pathIn("/search", ctx.lang, meta)} label={t("search.name")} />
      </>
    ),
  };
}
