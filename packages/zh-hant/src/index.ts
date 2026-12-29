import { Converter } from "opencc-js/cn2t";
import { OVERRIDES, type Override } from "./overrides.ts";

export { OVERRIDES, type Override } from "./overrides.ts";

const s2twp = Converter({ from: "cn", to: "twp" });

const BY_LENGTH = [...OVERRIDES].sort((a, b) => b.hans.length - a.hans.length);

const MARK = "";
const mark = (i: number) => `${MARK}${String.fromCharCode(0xe000 + i)}${MARK}`;
const MARKED = new RegExp(`${MARK}([\\uE000-\\uF8FE])${MARK}`, "g");

export function toTraditional(
  simplified: string,
  overrides: readonly Override[] = BY_LENGTH,
): string {
  if (simplified.includes(MARK)) return s2twp(simplified);
  const kept: string[] = [];
  let text = simplified;
  for (const o of overrides === BY_LENGTH ? overrides : longestFirst(overrides)) {
    if (!text.includes(o.hans)) continue;
    text = text.split(o.hans).join(mark(kept.length));
    kept.push(o.hant);
  }
  return s2twp(text).replace(MARKED, (_, c: string) => kept[c.charCodeAt(0) - 0xe000] ?? "");
}

function longestFirst(overrides: readonly Override[]): readonly Override[] {
  return [...overrides].sort((a, b) => b.hans.length - a.hans.length);
}
