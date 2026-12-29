/** @jsxImportSource dicranum */
/**
 * "The clippings" band of a topic imported from before 1.0 (ADR 0029,
 * decision 8; `imported.tsx`): the pages its old texts linked to, each in
 * its source's own words and with its own address. Nothing about them was
 * measured, so there are no roles and no counts. Sources are looked up by
 * the echo's group id; the model writes nothing here. A topic of today has
 * its sources in `first-seen.ts`.
 */
import type { SourceGroup, TopicPage } from "@bd/contracts";
import { Clippings, type ClippingsItem, kindOf, type SourceKind } from "@bd/ui/patterns";
import { CLIPPINGS_SCREEN } from "@bd/ui/tokens";
import type { JSX } from "dicranum/jsx-runtime";
import type { Translate } from "../strings/index.ts";
import { plainTitle } from "./echo-title.ts";

type Echo = TopicPage["clippings"][number];

/**
 * The echo's address when it is a web address. The contract takes any URL,
 * and an echo's comes from a source, so another scheme is never a link.
 */
export function webUrl(url: string): string | undefined {
  const scheme = URL.canParse(url) ? new URL(url).protocol : "";
  return scheme === "https:" || scheme === "http:" ? url : undefined;
}

/** Each source's earliest echo of echoes in time order. */
function firstOfEach(echoes: readonly Echo[]): Map<string, Echo> {
  const first = new Map<string, Echo>();
  for (const e of echoes) if (!first.has(e.groupId)) first.set(e.groupId, e);
  return first;
}

/**
 * The echoes of the first screen and the rest, each in time order. The
 * screen takes each source's first echo (the Clipping README: a clipping
 * stands for an independent source), the earliest sources first, then fills
 * with the earliest of the others.
 */
export function clippingScreen(
  clippings: readonly Echo[],
  screen: number,
): { shown: Echo[]; rest: Echo[] } {
  const echoes = [...clippings].sort(
    (a, b) => Date.parse(a.firstSeenAt) - Date.parse(b.firstSeenAt),
  );
  const first = new Set(firstOfEach(echoes).values());
  const order = [...first, ...echoes.filter((e) => !first.has(e))];
  const on = new Set(order.slice(0, screen));
  return { shown: echoes.filter((e) => on.has(e)), rest: echoes.filter((e) => !on.has(e)) };
}

/** The generic icon of an echo's source; a source the site does not list has the newspaper. */
export function sourceKind(groupId: string, groups: readonly SourceGroup[]): SourceKind {
  const group = groups.find((g) => g.id === groupId);
  return group === undefined ? "press" : kindOf(group.category);
}

/** "1 echo", "9 echoes". */
export const echoCountText = (count: number, t: Translate) =>
  t(count === 1 ? "topic.echoes.one" : "topic.echoes.other", { count });

/** The band; null for a topic with no echo to show. `time` writes an instant in the site's time zone. */
export function clippingsBand(
  topic: Pick<TopicPage, "clippings">,
  groups: readonly SourceGroup[],
  time: (at: string) => string,
  t: Translate,
  /** The line under the name. */
  note: string,
): JSX.Element | null {
  const { clippings } = topic;
  if (clippings.length === 0) return null;
  const { shown, rest } = clippingScreen(clippings, CLIPPINGS_SCREEN);
  // The echo's own news image as a thumbnail (ADR 0031, section 4): on the first screen only,
  // never under "more". The query layer gives none while news images are off.
  const item = (e: Echo, thumbs = false): ClippingsItem => {
    const href = webUrl(e.url);
    return {
      id: e.id,
      ...(href === undefined ? {} : { href }),
      ...(thumbs && e.image !== null
        ? { thumb: { src: e.image.url, width: e.image.width, height: e.image.height } }
        : {}),
      source: {
        name: e.groupName,
        kind: sourceKind(e.groupId, groups),
        fill: "outline",
      },
      title: plainTitle(e.title),
      seen: { at: e.firstSeenAt, text: t("clippings.seen", { time: time(e.firstSeenAt) }) },
    };
  };
  return (
    <Clippings
      id="clippings"
      name={t("clippings.name")}
      note={note}
      legend={{}}
      items={shown.map((e) => item(e, true))}
      {...(rest.length === 0
        ? {}
        : {
            rest: {
              items: rest.map((e) => item(e)),
              all: t("clippings.all", { count: clippings.length }),
              fewer: t("clippings.fewer"),
            },
          })}
    />
  );
}
