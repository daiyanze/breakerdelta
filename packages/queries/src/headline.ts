export const HEADLINE_MAX = 100;

const LINK = /(?:\bhttps?:\/\/|\bwww\.)\S+/giu;

const TRAILING = /[\s\-–—:|·•>»→]+$/u;

export function headlineText(title: string): string {
  const bare = title.replace(LINK, " ").replace(/\s+/gu, " ").trim().replace(TRAILING, "").trim();
  return cut(bare === "" ? title.trim() : bare);
}

function cut(text: string): string {
  const chars = [...text];
  if (chars.length <= HEADLINE_MAX) return text;
  const head = chars.slice(0, HEADLINE_MAX - 1).join("");
  const space = head.lastIndexOf(" ");
  const kept = space >= head.length / 2 ? head.slice(0, space) : head;
  return `${kept.replace(TRAILING, "").replace(/[,;.]+$/u, "")}…`;
}
