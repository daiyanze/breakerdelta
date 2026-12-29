import type { Language } from "@bd/contracts";
import type { CardOrientation } from "@bd/ports";

export const CARD_SIZE = {
  landscape: { width: 1200, height: 630 },
  tall: { width: 1080, height: 1920 },
} as const satisfies Record<CardOrientation, { width: number; height: number }>;

export const cardOrigin = (url: URL, meta: { canonicalOrigin: string }) =>
  meta.canonicalOrigin || url.origin;

export const cardPath = (slug: string, lang: Language, orientation: CardOrientation) =>
  `/og/topic/${slug}/${lang}-${orientation}.png`;

export const SITE_CARDS = ["front", "about"] as const;
export type SiteCardName = (typeof SITE_CARDS)[number];

export const siteCardPath = (card: SiteCardName, lang: Language) => `/og/site/${card}/${lang}.png`;
