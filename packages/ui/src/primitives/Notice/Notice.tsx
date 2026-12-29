/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";

export interface NoticeProps {
  title: string;
  text: { text: string; lang: string };
  kept: string;
}

export function Notice({ title, text, kept }: NoticeProps): JSX.Element {
  return (
    <article class="Notice">
      <h3 class="Notice-title">{title}</h3>
      <p class="Notice-change">
        <span lang={text.lang}>{text.text}</span>
        {text.text.endsWith("。") ? "" : " "}
        {kept}
      </p>
    </article>
  );
}
