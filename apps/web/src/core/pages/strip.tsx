/** @jsxImportSource dicranum */
import type { Edition, SiteMeta } from "@bd/contracts";
import type { LandingNameplateProps } from "@bd/ui/patterns";
import { ThemeSwitch } from "@bd/ui/primitives";
import type { JSX } from "dicranum/jsx-runtime";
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

const pad = (n: number) => String(n).padStart(2, "0");

export const clockOf = (local: Pick<LocalTime, "hour" | "minute">) =>
  `${pad(local.hour)}:${pad(local.minute)}`;

export interface PageStrip {
  tools: JSX.Element;
  dateline?: NonNullable<LandingNameplateProps["dateline"]>;
}

type StripEdition =
  | (Pick<Edition, "startsAt"> & Partial<Pick<Edition, "label" | "ranking" | "issue">>)
  | null;

export function datelineOf(
  lang: RouteContext["lang"],
  meta: Pick<SiteMeta, "timeZone">,
  edition: StripEdition,
): NonNullable<LandingNameplateProps["dateline"]> | undefined {
  if (edition === null) return undefined;
  const t = translator(lang);
  const local = localTime(new Date(edition.startsAt), meta.timeZone);
  const count = edition.ranking?.length;
  return {
    edition: [
      LOCAL_NAMES[lang]?.text,
      edition.issue == null ? undefined : t("bar.issue", { number: edition.issue }),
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
  };
}

export function pageStrip(
  ctx: Pick<RouteContext, "lang">,
  meta: Pick<SiteMeta, "languages" | "defaultLanguage" | "timeZone">,
  edition: StripEdition,
  menu: JSX.Element | null,
  beside?: {
    previous?: string;
    next?: string;
    editions?: readonly { label: string; href: string; current?: boolean }[];
  },
): PageStrip {
  const t = translator(ctx.lang);
  const line = datelineOf(ctx.lang, meta, edition);
  const dateline =
    line === undefined || beside === undefined
      ? line
      : {
          ...line,
          pager: {
            previous: {
              label: t("bar.previous"),
              ...(beside.previous === undefined ? {} : { href: beside.previous }),
            },
            next: {
              label: t("bar.next"),
              ...(beside.next === undefined ? {} : { href: beside.next }),
            },
          },
          ...(beside.editions === undefined || beside.editions.length < 2
            ? {}
            : { picker: { label: t("bar.editions"), items: beside.editions } }),
        };
  return {
    ...(dateline === undefined ? {} : { dateline }),
    tools: (
      <>
        {menu}
        <ThemeSwitch toDark={t("theme.toDark")} toLight={t("theme.toLight")} />
      </>
    ),
  };
}
