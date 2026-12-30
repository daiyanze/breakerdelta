/** @jsxImportSource react */
import type { ReactElement } from "react";
import { Kicker, type WaveLine, WaveRows } from "./Morning.tsx";
import { Block, type Frame, type Link, Shell, TextLink } from "./Shell.tsx";
import { font, SPACE } from "./style.ts";

export interface MonthlyData extends Frame {
  guide: { title: string; paragraphs: string[] } | null;
  tallest: { title: string; waves: WaveLine[] } | null;
  report: Link;
}

export function Monthly({ data }: { data: MonthlyData }): ReactElement {
  const { guide, tallest } = data;
  return (
    <Shell frame={data}>
      {guide ? (
        <Block>
          <Kicker>{guide.title}</Kicker>
          {guide.paragraphs.map((p, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: paragraphs have no id and never move
            <p key={i} style={{ margin: `0 0 ${SPACE.md}`, ...font("body") }}>
              {p}
            </p>
          ))}
        </Block>
      ) : null}
      {tallest ? (
        <Block ruled={guide !== null}>
          <Kicker>{tallest.title}</Kicker>
          <WaveRows waves={tallest.waves} />
        </Block>
      ) : null}
      <Block ruled={guide !== null || tallest !== null} last>
        <TextLink link={data.report} />
      </Block>
    </Shell>
  );
}
