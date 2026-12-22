/** @jsxImportSource preact */
/**
 * The new launches lane (新品) (owner, 2026-12-21) as a band of rows on the waves page (the front
 * page's own block is in `front-blocks.tsx`): `Edition.launches`, in the order code ranked them.
 */
import type { Edition, Language, Launch } from "@bd/contracts";
import { SourceEchoes } from "@bd/ui/patterns";
import type { VNode } from "preact";
import type { Translate } from "../strings/index.ts";
import { localTime } from "./strip.tsx";
import { stripTime } from "./topic.tsx";

/** The clock alone on the edition's own day, as the rows' narrow column fits; else the date too. */
export function seenAt(edition: Edition, timeZone: string, t: Translate) {
  const day = (at: string) => {
    const { year, month, day } = localTime(new Date(at), timeZone);
    return `${year}-${month}-${day}`;
  };
  const pad = (n: number) => String(n).padStart(2, "0");
  return (at: string) => {
    if (day(at) !== day(edition.startsAt)) return stripTime(at, timeZone, t);
    const { hour, minute } = localTime(new Date(at), timeZone);
    return `${pad(hour)}:${pad(minute)}`;
  };
}

/** A launch's line (ADR 0045) in the page's language, as a row's `summary`; none without. */
export function noteIn(
  launch: Launch,
  lang: Language,
): { summary?: { text: string; lang: string } } {
  const note = launch.notes.find((n) => n.lang === lang);
  return note === undefined ? {} : { summary: note };
}

/**
 * The launches of `edition` (the new launches lane (新品), owner 2026-12-21): new things
 * to try from the launch sites, not waves, each a row linking to where it
 * launched, in the order code ranked them. Nothing when there is none.
 */
export function launches(
  edition: Edition,
  timeZone: string,
  t: Translate,
  lang: Language,
): VNode | null {
  if (edition.launches.length === 0) return null;
  const seen = seenAt(edition, timeZone, t);
  return (
    <SourceEchoes
      id="launches"
      name={t("launches.name")}
      note={t("launches.note")}
      empty=""
      echoes={edition.launches.map((l) => ({
        id: l.id,
        href: l.url,
        seen: { text: seen(l.firstSeenAt), at: l.firstSeenAt },
        title: l.sourceHeadline,
        note: t(l.launchSources === 1 ? "launches.row.one" : "launches.row.other", {
          group: l.groupName,
          sources: l.launchSources,
        }),
        ...noteIn(l, lang),
      }))}
    />
  );
}
