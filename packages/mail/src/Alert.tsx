/** @jsxImportSource react */
import type { ReactElement } from "react";
import { type WaveLine, WaveRows } from "./Morning.tsx";
import { Block, type Frame, type Link, Shell, TextLink } from "./Shell.tsx";
import { font, INK, INK_2, SPACE, THIN } from "./style.ts";

export interface AlertData extends Frame {
  intro: string;
  groups: { title: string; waves: WaveLine[] }[];
  note?: string;
  manage: Link;
}

export function Alert({ data }: { data: AlertData }): ReactElement {
  return (
    <Shell frame={data}>
      <Block>
        <p style={{ margin: 0, ...font("clip-headline"), color: INK }}>{data.intro}</p>
      </Block>
      {data.groups.map((g) => (
        <Block key={g.title}>
          <h2
            style={{
              margin: 0,
              paddingBottom: SPACE.xs,
              borderBottom: `${THIN} solid ${INK}`,
              ...font("label"),
              color: INK,
            }}
          >
            {g.title}
          </h2>
          <WaveRows waves={g.waves} />
        </Block>
      ))}
      <Block last>
        {data.note === undefined ? null : (
          <p style={{ margin: `0 0 ${SPACE.md}`, ...font("small"), color: INK_2 }}>{data.note}</p>
        )}
        <TextLink link={data.manage} />
      </Block>
    </Shell>
  );
}
