/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import SourceTileIsland from "./SourceTile.island.tsx";
import { type SourceTileProps, Tile } from "./tile.tsx";

export { kindOf, SOURCE_KINDS, type SourceKind, type SourceTileProps } from "./tile.tsx";

export function SourceTile(props: SourceTileProps): JSX.Element {
  return props.favicon === undefined ? <Tile {...props} /> : <SourceTileIsland {...props} />;
}
