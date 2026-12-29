/** @jsxImportSource react */
import type { ReactElement } from "react";
import { Shell } from "../Shell.tsx";
import { font, INK, INK_2, SPACE } from "../style.ts";
import { type NoticeData, Written } from "./Notice.tsx";

export interface CorrectionData extends NoticeData {
  wroteLabel: string;
  wrote: string;
  shouldLabel: string;
  should: string;
}

export function Correction({ data }: { data: CorrectionData }): ReactElement {
  const label = { margin: `0 0 ${SPACE.xs}`, ...font("kicker"), color: INK_2 };
  const line = { margin: `0 0 ${SPACE.md}`, ...font("body"), color: INK };
  return (
    <Shell frame={{ ...data, tagTone: "red" }}>
      <Written data={data}>
        <div>
          <p style={label}>{data.wroteLabel}</p>
          <p style={line}>
            <s style={{ textDecoration: "line-through", color: INK_2 }}>{data.wrote}</s>
          </p>
          <p style={label}>{data.shouldLabel}</p>
          <p style={line}>
            <strong style={{ fontWeight: 700 }}>{data.should}</strong>
          </p>
        </div>
      </Written>
    </Shell>
  );
}
