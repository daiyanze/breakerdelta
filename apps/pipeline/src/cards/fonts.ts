export const CARD_FONTS = [
  "fraunces-900-large",
  "fraunces-900",
  "fraunces-900-ext",
  "fraunces-400-italic-kicker",
  "fraunces-900-number",
  "noto-serif-sc-900",
  "noto-serif-tc-900",
  "noto-serif-tc-900-forms",
  "noto-serif-jp-900",
  "noto-serif-sc-500-kicker",
  "noto-serif-tc-500-kicker",
  "noto-serif-jp-500-kicker",
  "instrument-sans-600-edition",
  "instrument-sans-700-counts",
  "noto-sans-sc-600-edition",
  "noto-sans-sc-700-counts",
  "noto-sans-tc-600-edition",
  "noto-sans-tc-700-counts",
  "noto-sans-jp-600-edition",
  "noto-sans-jp-700-counts",
] as const;
export type CardFont = (typeof CARD_FONTS)[number];

export type CardFontData = Readonly<Record<CardFont, ArrayBuffer>>;

export function displayFonts(lang: string, large = false): CardFont[] {
  const ja = /^ja(-|$)/i.test(lang);
  const hant = /^zh-hant(-|$)/i.test(lang);
  return [
    ...(large ? (["fraunces-900-large"] as const) : []),
    "fraunces-900",
    "fraunces-900-ext",
    ...(ja
      ? (["noto-serif-jp-900", "noto-serif-sc-900"] as const)
      : hant
        ? (["noto-serif-tc-900", "noto-serif-tc-900-forms", "noto-serif-jp-900"] as const)
        : (["noto-serif-sc-900", "noto-serif-jp-900"] as const)),
  ];
}
