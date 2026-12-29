import { initWasm, Resvg } from "@resvg/resvg-wasm";
import satori, { init } from "satori/standalone";
import type { CardFont, CardFontData } from "./fonts.ts";

type Wasm = WebAssembly.Module | ArrayBuffer;

export interface CardAssets {
  resvg: Wasm;
  yoga: Wasm;
  fonts: CardFontData;
  icon: string;
}

export interface Box {
  type: "div";
  props: { style: Style; children?: string | readonly Box[] };
}
export type Style = Readonly<Record<string, string | number>>;

export function box(style: Style, children?: string | readonly Box[]): Box {
  const props = children === undefined ? { style } : { style, children };
  return { type: "div", props };
}

export type Size = { width: number; height: number } | { width: number } | { height: number };

export interface Laid {
  svg: string;
  width: number;
  height: number;
}

export interface CardEngine {
  icon: string;
  layout(tree: Box, size: Size, fonts: readonly CardFont[]): Promise<Laid>;
  png(svg: string): Uint8Array;
}

function once(load: (wasm: Wasm) => Promise<void>): (wasm: Wasm) => Promise<void> {
  let done: Promise<void> | null = null;
  return (wasm) => {
    done ??= load(wasm).catch((err) => {
      done = null;
      throw err;
    });
    return done;
  };
}
const startResvg = once((wasm) => initWasm(wasm));
const startYoga = once((wasm) => init(wasm));

export async function cardEngine(assets: CardAssets): Promise<CardEngine> {
  await startResvg(assets.resvg);
  await startYoga(assets.yoga);

  type Fonts = Parameters<typeof satori>[1]["fonts"];
  const lists = new Map<string, Fonts>();
  const list = (names: readonly CardFont[]): Fonts => {
    const key = names.join(" ");
    const made = lists.get(key);
    if (made !== undefined) return made;
    const next: Fonts = names.map((name) => ({ name, data: assets.fonts[name], weight: 400 }));
    lists.set(key, next);
    return next;
  };

  return {
    icon: assets.icon,
    async layout(tree, size, fonts) {
      const svg = await satori(tree as Parameters<typeof satori>[0], {
        ...size,
        fonts: list(fonts),
      });
      const found = /^<svg width="([\d.]+)" height="([\d.]+)"/.exec(svg);
      if (found === null) throw new Error("satori wrote no size");
      return { svg, width: Number(found[1]), height: Number(found[2]) };
    },
    png(svg) {
      const resvg = new Resvg(svg);
      try {
        const image = resvg.render();
        try {
          return image.asPng();
        } finally {
          image.free();
        }
      } finally {
        resvg.free();
      }
    },
  };
}
