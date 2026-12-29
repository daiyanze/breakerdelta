/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";

export interface MarkRange {
  start: number;
  end: number;
}

export interface MarkedText {
  text: string;
  lang: string;
  marks: readonly MarkRange[];
}

export function markedParts(
  text: string,
  marks: readonly MarkRange[],
): { text: string; marked: boolean }[] {
  const fit = marks
    .filter(
      (m) =>
        Number.isInteger(m.start) && Number.isInteger(m.end) && m.start >= 0 && m.end > m.start,
    )
    .filter((m) => m.end <= text.length)
    .sort((a, b) => a.start - b.start);
  const merged: MarkRange[] = [];
  for (const m of fit) {
    const last = merged.at(-1);
    if (last !== undefined && m.start <= last.end) last.end = Math.max(last.end, m.end);
    else merged.push({ ...m });
  }
  const parts: { text: string; marked: boolean }[] = [];
  let at = 0;
  for (const m of merged) {
    if (m.start > at) parts.push({ text: text.slice(at, m.start), marked: false });
    parts.push({ text: text.slice(m.start, m.end), marked: true });
    at = m.end;
  }
  if (at < text.length) parts.push({ text: text.slice(at), marked: false });
  return parts;
}

export function Marked(props: { text: string; marks: readonly MarkRange[] }): JSX.Element {
  return (
    <>
      {markedParts(props.text, props.marks).map((p) =>
        p.marked ? <mark class="SearchResults-mark">{p.text}</mark> : p.text,
      )}
    </>
  );
}
