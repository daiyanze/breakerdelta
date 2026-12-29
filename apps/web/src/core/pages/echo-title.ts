import type { OriginalText } from "@bd/contracts";

const LINK = /(?:\bhttps?:\/\/|\bwww\.)\S+/giu;

const TRAILING = /[\s\-–—:|·•>»→]+$/u;

export function plainTitleText(text: string): string {
  const bare = text.replace(LINK, " ").replace(/\s+/gu, " ").trim().replace(TRAILING, "").trim();
  return bare === "" ? text : bare;
}

export function plainTitle(title: OriginalText): OriginalText {
  return { lang: title.lang, text: plainTitleText(title.text) };
}
