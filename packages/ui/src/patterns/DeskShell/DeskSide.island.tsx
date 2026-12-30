/** @jsxImportSource dicranum */
import { onCleanup, onMount } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { island } from "../../runtime/island.ts";

export interface DeskSideProps {
  side: string;
}

function DeskSide(props: DeskSideProps): JSX.Element {
  onMount(() => {
    const side = document.getElementById(props.side);
    const button = document.querySelector(`[popovertarget="${props.side}"]`);
    if (side === null || button === null) return;
    const set = () => {
      const narrow = getComputedStyle(button).display !== "none";
      if (narrow === side.hasAttribute("popover")) return;
      if (narrow) side.popover = "auto";
      else side.removeAttribute("popover");
    };
    set();
    side.querySelector('[aria-current="page"]')?.scrollIntoView({ block: "nearest" });
    window.addEventListener("resize", set);
    onCleanup(() => window.removeEventListener("resize", set));
  });
  return <span hidden />;
}

export default island("DeskSide", DeskSide);
