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
import { type WaveLine, WaveRows } from "./Morning.tsx";
import { Block, type Frame, type Link, Shell, TextLink } from "./Shell.tsx";
import { font, INK, INK_2, SPACE, THIN } from "./style.ts";

export interface AlertData extends Frame {
  /** One sentence over the blocks: how many waves have news. */
  intro: string;
  /** The blocks, in order; an empty one is left out by the caller. */
  groups: { title: string; waves: WaveLine[] }[];
  /** Under the blocks: how many alert emails a day at most; left out when not known. */
  note?: string;
  /** The preferences page, where the reader changes what they follow. */
  manage: Link;
}

/**
 * The newspaper's layout (owner's prototype, 2026-12-29): one sentence, then
 * each kind of news under its name with a thin rule, each wave a red dot,
 * its title, one sentence and its figures.
 */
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
