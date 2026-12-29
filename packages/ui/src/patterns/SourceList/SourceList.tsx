/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { Band } from "../Band/Band.tsx";
import { SourceRow, type SourceRowProps } from "../SourceRow/SourceRow.tsx";

export type SourceListRow = Omit<SourceRowProps, "share"> & { echoes: number };

export interface SourceListProps {
  id: string;
  name: string;
  note: string;
  rows: readonly SourceListRow[];
}

export function shares(rows: readonly { echoes: number }[]): number[] {
  const most = Math.max(0, ...rows.map((r) => r.echoes));
  return rows.map((r) => (most === 0 ? 0 : (r.echoes / most) * 100));
}

export function SourceList(props: SourceListProps): JSX.Element {
  const lengths = shares(props.rows);
  return (
    <Band id={props.id} name={props.name} note={props.note}>
      <ul class="SourceList">
        {props.rows.map(({ echoes: _, ...row }, i) => (
          <li class="SourceList-item">
            <SourceRow {...row} share={lengths[i] ?? 0} />
          </li>
        ))}
      </ul>
    </Band>
  );
}
