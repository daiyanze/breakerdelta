/** @jsxImportSource dicranum */
/**
 * The correction notice (design system component Notice, board 03, #127): a
 * small double-ruled box, as a newspaper prints a notice: a red bold title
 * with the time, what changed, and that the original stands beside it.
 * Styles: `Notice.css`.
 */
import type { JSX } from "dicranum/jsx-runtime";

export interface NoticeProps {
  /** Its title with the time: "Correction, Nov 18 at 09:30". */
  title: string;
  /** What changed, in its own language (`lang`, BCP 47). */
  text: { text: string; lang: string };
  /** That the original is kept. */
  kept: string;
}

export function Notice({ title, text, kept }: NoticeProps): JSX.Element {
  return (
    <article class="Notice">
      <h3 class="Notice-title">{title}</h3>
      <p class="Notice-change">
        <span lang={text.lang}>{text.text}</span>
        {/* A full-width stop brings its own space. */}
        {text.text.endsWith("。") ? "" : " "}
        {kept}
      </p>
    </article>
  );
}
