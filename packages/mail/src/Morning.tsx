/** @jsxImportSource react */
import type { ReactElement } from "react";
import { Block, Button, type Frame, type Link, Shell, TextLink } from "./Shell.tsx";
import { font, HAIR, INK, INK_2, RED, SPACE, THIN } from "./style.ts";

export interface WaveLine {
  height: string;
  rank?: string;
  dot?: boolean;
  summary?: string;
  title: string;
  meta: string;
  href: string;
  follow?: Link;
}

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
    kicker: string;
    title: string;
    height: string;
    summary: string | null;
    meta: string;
    link: Link;
    follow?: Link;
  } | null;
  also: { title: string; waves: WaveLine[] } | null;
  launches?: { title: string; note: string; signals: EarlyLine[] } | null;
  early: { title: string; note: string; signals: EarlyLine[] } | null;
  front: Link;
}

export interface EarlyLine {
  title: string;
  meta: string;
  href: string;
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
