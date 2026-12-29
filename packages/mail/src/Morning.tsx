/** @jsxImportSource react */
/**
 * The morning edition (#143, board 29): the wave-count tag, the tallest
 * wave with its summary when one may be shown, four "Also up" waves, the
 * early signals (#677: unconfirmed, each linking to where it was first
 * seen), and the footer's links to switch
 * to weekly and to unsubscribe. Every piece of text, numbers included, comes
 * in `data` already written: the pipeline picks the reader's language and
 * leaves out a summary published as unverified.
 */
import type { ReactElement } from "react";
import { Block, Button, type Frame, type Link, Shell, TextLink } from "./Shell.tsx";
import { font, HAIR, INK, INK_2, RED, SPACE, THIN } from "./style.ts";

/**
 * A wave in a list: its name and one line about it, after its place in the
 * list when it has one (owner's prototype, 2026-12-28: a ranked list, the
 * height said in `meta`), else after its height.
 */
export interface WaveLine {
  height: string;
  /** Its place in the list, "2"; shown in place of the height. */
  rank?: string;
  /** A red dot in place of the number (the alert email): news of one wave, not a place in a list. */
  dot?: boolean;
  /** One sentence of its summary, under the title; left out when none may be shown. */
  summary?: string;
  title: string;
  meta: string;
  href: string;
  /** The reader's own "follow this wave" link (ADR 0041); absent when there is none to offer. */
  follow?: Link;
}

/** The meta line, with the follow link after it when there is one. */
export function MetaLine({
  meta,
  follow,
}: {
  meta: string;
  follow?: Link | undefined;
}): ReactElement {
  return (
    <p style={{ margin: `${SPACE.xs} 0 0`, ...font("small"), color: INK_2 }}>
      {meta}
      {follow ? (
        <>
          {" · "}
          <a href={follow.href} style={{ color: INK }}>
            {follow.label}
          </a>
        </>
      ) : null}
    </p>
  );
}

export interface MorningData extends Frame {
  lead: {
    /** "Tallest wave this morning". */
    kicker: string;
    title: string;
    /** Not shown since 2026-12-28: a newspaper's lead has no number over its headline. */
    height: string;
    /** The summary's text; null when there is none to show. */
    summary: string | null;
    /** Sources, echoes and the change, and who wrote the summary. */
    meta: string;
    link: Link;
    /** The reader's own "follow this wave" link (ADR 0041). */
    follow?: Link;
  } | null;
  also: { title: string; waves: WaveLine[] } | null;
  /**
   * New launches (新品, owner 2026-12-21), after the waves: each links to
   * where it launched; null when there is none.
   */
  launches?: { title: string; note: string; signals: EarlyLine[] } | null;
  /** Early signals (#677), at the end; null when there is none. */
  early: { title: string; note: string; signals: EarlyLine[] } | null;
  front: Link;
}

/** An early signal: its source's own headline, linked to that echo, and one line about it. */
export interface EarlyLine {
  title: string;
  meta: string;
  href: string;
  /** One more line under the title: what a new launch is (ADR 0045); left out with none. */
  summary?: string;
}

export function EarlyRows({ signals }: { signals: EarlyLine[] }): ReactElement {
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}>
      <tbody>
        {signals.map((e) => (
          <tr key={e.href}>
            <td
              valign="top"
              style={{ padding: `${SPACE.sm} 0`, borderTop: `${THIN} solid ${HAIR}` }}
            >
              <a href={e.href} style={{ color: INK, textDecoration: "none", ...font("label") }}>
                {e.title}
              </a>
              {e.summary === undefined ? null : (
                <p style={{ margin: `${SPACE.xs} 0 0`, ...font("small"), color: INK }}>
                  {e.summary}
                </p>
              )}
              <p style={{ margin: `${SPACE.xs} 0 0`, ...font("small"), color: INK_2 }}>{e.meta}</p>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function WaveRows({ waves }: { waves: WaveLine[] }): ReactElement {
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}>
      <tbody>
        {waves.map((w) => (
          <tr key={w.href}>
            <td
              width={w.dot === true ? 20 : w.rank === undefined ? 64 : 40}
              valign="top"
              style={{
                ...font("clip-headline"),
                fontWeight: 900,
                color: INK,
                padding: `${SPACE.sm} 0`,
                borderTop: `${THIN} solid ${HAIR}`,
              }}
            >
              {w.dot === true ? <span style={{ color: RED }}>●</span> : (w.rank ?? w.height)}
            </td>
            <td
              valign="top"
              style={{ padding: `${SPACE.sm} 0`, borderTop: `${THIN} solid ${HAIR}` }}
            >
              <a
                href={w.href}
                style={{
                  color: INK,
                  textDecoration: "none",
                  ...font(w.rank === undefined && w.dot !== true ? "label" : "clip-headline"),
                }}
              >
                {w.title}
              </a>
              {w.summary === undefined ? null : (
                <p style={{ margin: `${SPACE.xs} 0 0`, ...font("small"), color: INK }}>
                  {w.summary}
                </p>
              )}
              <MetaLine meta={w.meta} follow={w.follow} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function Kicker({ children }: { children: string }): ReactElement {
  return <p style={{ margin: `0 0 ${SPACE.sm}`, ...font("kicker"), color: INK_2 }}>{children}</p>;
}

export function Morning({ data }: { data: MorningData }): ReactElement {
  const { lead, also, launches, early } = data;
  return (
    <Shell frame={data}>
      {lead ? (
        <Block>
          <Kicker>{lead.kicker}</Kicker>
          <h1 style={{ margin: `0 0 ${SPACE.md}`, ...font("headline-3"), color: INK }}>
            {lead.title}
          </h1>
          {lead.summary ? (
            <p style={{ margin: `0 0 ${SPACE.sm}`, ...font("body") }}>{lead.summary}</p>
          ) : null}
          <p style={{ margin: `0 0 ${SPACE.md}`, ...font("small"), color: INK_2 }}>{lead.meta}</p>
          <Button link={lead.link} />
          {lead.follow ? (
            <p style={{ margin: `${SPACE.sm} 0 0`, ...font("small") }}>
              <TextLink link={lead.follow} />
            </p>
          ) : null}
        </Block>
      ) : null}
      {also ? (
        <Block ruled>
          <Kicker>{also.title}</Kicker>
          <WaveRows waves={also.waves} />
        </Block>
      ) : null}
      {launches ? (
        <Block ruled>
          <Kicker>{launches.title}</Kicker>
          <p style={{ margin: `0 0 ${SPACE.sm}`, ...font("small"), color: INK_2 }}>
            {launches.note}
          </p>
          <EarlyRows signals={launches.signals} />
        </Block>
      ) : null}
      {early ? (
        <Block ruled>
          <Kicker>{early.title}</Kicker>
          <p style={{ margin: `0 0 ${SPACE.sm}`, ...font("small"), color: INK_2 }}>{early.note}</p>
          <EarlyRows signals={early.signals} />
        </Block>
      ) : null}
      <Block ruled last>
        <TextLink link={data.front} />
      </Block>
    </Shell>
  );
}
