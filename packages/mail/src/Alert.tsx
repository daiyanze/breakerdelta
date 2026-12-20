/** @jsxImportSource react */
/**
 * A wave alert (ADR 0041): what happened to the categories and waves a
 * reader follows since their last alert email. One block per kind of news
 * (new waves in a followed category, followed waves that rose, followed
 * waves whose summary was corrected or withdrawn), each a list of waves,
 * and a link to the page where the reader changes what they follow. Every
 * piece of text comes in `data` already written.
 */
import type { ReactElement } from "react";
import { Kicker, type WaveLine, WaveRows } from "./Morning.tsx";
import { Block, type Frame, type Link, Shell, TextLink } from "./Shell.tsx";

export interface AlertData extends Frame {
  /** The blocks, in order; an empty one is left out by the caller. */
  groups: { title: string; waves: WaveLine[] }[];
  /** The preferences page, where the reader changes what they follow. */
  manage: Link;
}

export function Alert({ data }: { data: AlertData }): ReactElement {
  return (
    <Shell frame={data}>
      {data.groups.map((g, i) => (
        <Block key={g.title} ruled={i > 0}>
          <Kicker>{g.title}</Kicker>
          <WaveRows waves={g.waves} />
        </Block>
      ))}
      <Block ruled={data.groups.length > 0} last>
        <TextLink link={data.manage} />
      </Block>
    </Shell>
  );
}
