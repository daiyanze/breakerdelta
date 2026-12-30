/** @jsxImportSource react */
import type { ReactElement } from "react";
import { Kicker, type WaveLine, WaveRows } from "./Morning.tsx";
import { Block, type Frame, type Link, Shell, TextLink } from "./Shell.tsx";
import { font, HAIR, INK, INK_2, SPACE, THIN } from "./style.ts";

const CHART = 96;

export interface WeeklyData extends Frame {
  sea: {
    title: string;
    text: string;
    days: { name: string; count: number; label: string }[];
  };
  tallest: { title: string; waves: WaveLine[] } | null;
  now: Link;
}

function Chart({ days }: { days: WeeklyData["sea"]["days"] }): ReactElement {
  const top = Math.max(1, ...days.map((d) => d.count));
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0}>
      <tbody>
        <tr>
          {days.map((d) => (
            <td key={d.name} width="14%" valign="bottom" align="center" height={CHART}>
              <div style={{ ...font("small"), color: INK_2, paddingBottom: SPACE.xs }}>
                {d.label}
              </div>
              <div
                style={{
                  width: "60%",
                  height: Math.round((CHART * d.count) / top),
                  background: INK,
                  lineHeight: 0,
                  fontSize: 0,
                }}
              />
            </td>
          ))}
        </tr>
        <tr>
          {days.map((d) => (
            <td
              key={d.name}
              width="14%"
              align="center"
              style={{
                ...font("small"),
                color: INK,
                paddingTop: SPACE.xs,
                borderTop: `${THIN} solid ${HAIR}`,
              }}
            >
              {d.name}
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

export function Weekly({ data }: { data: WeeklyData }): ReactElement {
  const { sea, tallest } = data;
  return (
    <Shell frame={data}>
      <Block>
        <Kicker>{sea.title}</Kicker>
        <p style={{ margin: `0 0 ${SPACE.md}`, ...font("body") }}>{sea.text}</p>
        <Chart days={sea.days} />
      </Block>
      {tallest ? (
        <Block ruled>
          <Kicker>{tallest.title}</Kicker>
          <WaveRows waves={tallest.waves} />
        </Block>
      ) : null}
      <Block ruled last>
        <TextLink link={data.now} />
      </Block>
    </Shell>
  );
}
