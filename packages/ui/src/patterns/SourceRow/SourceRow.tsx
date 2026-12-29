/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { SourceTile, type SourceTileProps } from "../SourceTile/SourceTile.tsx";

export interface SourceRowProps {
  href?: string;
  name: string;
  description: { text: string; lang: string };
  tile: Pick<SourceTileProps, "fill" | "kind" | "label">;
  count: string;
  share: number;
  status: { text: string; problem: boolean };
}

export function barShare(share: number): number {
  return Math.min(100, Math.max(0, Math.round(share)));
}

export function SourceRow(props: SourceRowProps): JSX.Element {
  return (
    <div class="SourceRow">
      <div class="SourceRow-source">
        {props.href === undefined ? (
          <span class="SourceRow-link">
            <SourceTile name={props.name} {...props.tile} />
          </span>
        ) : (
          <a class="SourceRow-link" href={props.href}>
            <SourceTile name={props.name} {...props.tile} />
          </a>
        )}
        <span class="SourceRow-description" lang={props.description.lang}>
          {props.description.text}
        </span>
      </div>
      <div class="SourceRow-count">
        <svg
          class="SourceRow-bar"
          viewBox="0 0 100 1"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <rect class="SourceRow-track" width={100} height={1} />
          <rect class="SourceRow-value" width={barShare(props.share)} height={1} />
        </svg>
        <span class="SourceRow-number">{props.count}</span>
      </div>
      <p class="SourceRow-status" data-problem={props.status.problem ? "" : undefined}>
        {props.status.text}
      </p>
    </div>
  );
}
