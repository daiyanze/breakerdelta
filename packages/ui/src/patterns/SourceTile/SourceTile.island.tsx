/** @jsxImportSource dicranum */
import { onMount, signal } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { island } from "../../runtime/island.ts";
import { faviconLoaded, type SourceTileProps, Tile } from "./tile.tsx";

function SourceTile(props: SourceTileProps): JSX.Element {
  const loaded = signal(false);
  let img: HTMLImageElement | null = null;
  const look = () => {
    loaded.value = faviconLoaded(img);
  };
  const ref = (el: HTMLImageElement) => {
    img = el;
  };
  onMount(look);
  return <Tile {...props} faviconState={{ loaded: () => loaded.value, ref, onLoad: look }} />;
}

export default island("SourceTile", SourceTile);
