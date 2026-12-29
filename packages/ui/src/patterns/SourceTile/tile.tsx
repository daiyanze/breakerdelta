/** @jsxImportSource dicranum */
import type { SourceGroup } from "@bd/contracts";
import type { Child, JSX } from "dicranum/jsx-runtime";

export const SOURCE_KINDS = ["forum", "account", "press", "search", "mail", "code"] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

export interface SourceTileProps {
  name: string;
  fill: "solid" | "outline";
  kind: SourceKind;
  favicon?: string;
  label?: string;
  size?: "regular" | "small" | "large";
}

export function kindOf(category: SourceGroup["category"]): SourceKind {
  switch (category) {
    case "forum":
      return "forum";
    case "key_accounts":
      return "account";
    case "search":
      return "search";
    case "code_host":
      return "code";
    default:
      return "press";
  }
}

export function faviconLoaded(img: { complete: boolean; naturalWidth: number } | null): boolean {
  return img !== null && img.complete && img.naturalWidth > 0;
}

function Glyph(props: { kind: SourceKind }): JSX.Element {
  const shapes: Record<SourceKind, JSX.Element> = {
    forum: <path d="M3 4 H15 V12 H8 L5 15 V12 H3 Z" />,
    account: (
      <>
        <circle cx="9" cy="6" r="3" />
        <path d="M3 15.5 C3 12 6 10.8 9 10.8 S15 12 15 15.5" />
      </>
    ),
    press: (
      <path d="M3 3 H13 V15 H3 Z M13 6 H15.5 V15 H13 M5.5 6.5 H10.5 M5.5 9.5 H10.5 M5.5 12.5 H10.5" />
    ),
    search: (
      <>
        <circle cx="8" cy="8" r="4.8" />
        <path d="M11.6 11.6 L15.5 15.5" />
      </>
    ),
    mail: <path d="M2.5 4.5 H15.5 V13.5 H2.5 Z M2.5 5 L9 10 L15.5 5" />,
    code: <path d="M6.5 5 L2.5 9 L6.5 13 M11.5 5 L15.5 9 L11.5 13" />,
  };
  return (
    <svg class="SourceTile-glyph" viewBox="0 0 18 18" aria-hidden="true" data-kind={props.kind}>
      {shapes[props.kind]}
    </svg>
  );
}

export interface FaviconState {
  loaded: () => boolean;
  ref: (img: HTMLImageElement) => void;
  onLoad: () => void;
}

export function Tile(
  props: SourceTileProps & { faviconState?: FaviconState; marked?: Child },
): JSX.Element {
  const named =
    props.label === undefined
      ? { "aria-hidden": true as const }
      : { role: "img" as const, "aria-label": props.label };
  const state = props.faviconState;
  return (
    <span class="SourceTile" data-size={props.size ?? "regular"}>
      <span class="SourceTile-tile" data-fill={props.fill} {...named}>
        {props.favicon !== undefined && state !== undefined ? (
          <img
            ref={state.ref}
            class="SourceTile-favicon"
            src={props.favicon}
            alt=""
            decoding="async"
            referrerpolicy="no-referrer"
            data-loaded={() => state.loaded()}
            onLoad={state.onLoad}
          />
        ) : null}
        <Glyph kind={props.kind} />
      </span>
      <span class="SourceTile-name">{props.marked ?? props.name}</span>
    </span>
  );
}
