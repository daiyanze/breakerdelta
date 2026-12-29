/** @jsxImportSource react */
import type { ReactElement } from "react";
import { Block, Button, type Frame, type Link, Shell } from "../Shell.tsx";
import { font, INK, SPACE } from "../style.ts";
import { Body } from "./Body.tsx";

export interface NoticeData extends Frame {
  headline: string;
  message: string;
  button: Link | null;
}

export function Written({
  data,
  children,
}: {
  data: NoticeData;
  children?: ReactElement | null;
}): ReactElement {
  return (
    <Block last>
      <h1 style={{ margin: `0 0 ${SPACE.md}`, ...font("section"), color: INK }}>{data.headline}</h1>
      {children ?? null}
      <Body message={data.message} />
      {data.button ? <Button link={data.button} /> : null}
    </Block>
  );
}

export function Notice({ data }: { data: NoticeData }): ReactElement {
  return (
    <Shell frame={{ ...data, tagTone: "sun" }}>
      <Written data={data} />
    </Shell>
  );
}
