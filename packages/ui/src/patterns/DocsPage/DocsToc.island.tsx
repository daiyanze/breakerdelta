/** @jsxImportSource dicranum */
import { listen, onCleanup, onMount } from "dicranum";
import { island } from "../../runtime/island.ts";

export const READ_LINE = 0.25;

export function currentIndex(tops: readonly number[], line: number, atEnd = false): number {
  if (atEnd && tops.length > 0) return tops.length - 1;
  let at = 0;
  tops.forEach((top, i) => {
    if (top <= line) at = i;
  });
  return at;
}

function DocsToc() {
  let here: HTMLSpanElement | null = null;
  onMount(() => {
    const toc = here?.closest(".DocsPage-toc");
    if (toc === null || toc === undefined) return;
    const entries = [...toc.querySelectorAll<HTMLAnchorElement>("a.DocsPage-entry")];
    const headings = entries.map((a) =>
      document.getElementById(decodeURIComponent(a.hash.slice(1))),
    );
    const show = (at: number) => {
      entries.forEach((a, i) => {
        if (i === at) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
    };
    let frame = 0;
    let followed = -1;
    let landed: number | null = null;
    const mark = () => {
      frame = 0;
      if (followed !== -1) {
        if (landed === null) landed = window.scrollY;
        if (Math.abs(window.scrollY - landed) < 8) return show(followed);
        followed = -1;
      }
      const tops = headings.map((h) => h?.getBoundingClientRect().top ?? Number.POSITIVE_INFINITY);
      const end = document.documentElement;
      const atEnd = window.innerHeight + window.scrollY >= end.scrollHeight - 2;
      show(currentIndex(tops, window.innerHeight * READ_LINE, atEnd));
    };
    const soon = () => {
      if (frame === 0) frame = requestAnimationFrame(mark);
    };
    const follow = (event: Event) => {
      const i = entries.indexOf(event.currentTarget as HTMLAnchorElement);
      if (i === -1) return;
      followed = i;
      landed = null;
      show(i);
    };
    for (const a of entries) listen(a, "click", follow);
    mark();
    listen(window, "scroll", soon, { passive: true });
    listen(window, "resize", soon);
    onCleanup(() => {
      if (frame !== 0) cancelAnimationFrame(frame);
    });
  });
  return (
    <span
      ref={(el) => {
        here = el;
      }}
      hidden
    />
  );
}

export default island("DocsToc", DocsToc);
