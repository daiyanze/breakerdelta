import type { Blobs, ShareCards } from "@bd/ports";
import { type CardAssets, type CardEngine, cardEngine } from "./engine.ts";
import { cardSvg } from "./layout.ts";
import {
  type AnyCard,
  cardKey,
  cardStamp,
  parseRequest,
  siteCardKey,
  siteCardStamp,
} from "./request.ts";
import { siteCardSvg } from "./site.ts";
import { hasStamp, withStamp } from "./stamp.ts";

export type { CardAssets } from "./engine.ts";
export { CARD_FONTS, type CardFont, type CardFontData } from "./fonts.ts";
export { CardRequestError } from "./request.ts";

export function cardEngineFrom(
  assets: () => CardAssets | Promise<CardAssets>,
): () => Promise<CardEngine> {
  let loaded: Promise<CardEngine> | null = null;
  return () => {
    loaded ??= Promise.resolve()
      .then(assets)
      .then(cardEngine)
      .catch((err) => {
        loaded = null;
        throw err;
      });
    return loaded;
  };
}

function drawing(parsed: AnyCard): {
  key: string;
  stamp: Promise<string>;
  svg: (engine: CardEngine) => Promise<string>;
} {
  if (parsed.kind === "site") {
    const { card } = parsed;
    return {
      key: siteCardKey(card),
      stamp: siteCardStamp(card),
      svg: (engine) => siteCardSvg(engine, card),
    };
  }
  const { card } = parsed;
  return { key: cardKey(card), stamp: cardStamp(card), svg: (engine) => cardSvg(engine, card) };
}

export function createShareCards(blobs: Blobs, engine: () => Promise<CardEngine>): ShareCards {
  return {
    async card(request) {
      const { key, stamp: stamping, svg } = drawing(parseRequest(request));
      const stamp = await stamping;
      const stored = await blobs.get(key);
      if (stored !== null && hasStamp(stored, stamp)) return stored;
      const made = await engine();
      const png = withStamp(made.png(await svg(made)), stamp);
      await blobs.put(key, png, "image/png");
      return png;
    },
  };
}
