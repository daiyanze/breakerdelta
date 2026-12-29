/** @jsxImportSource dicranum */
/** What the pages share about an echo: its address and its count, in words. */
import type { Translate } from "../strings/index.ts";

/**
 * The echo's address when it is a web address. The contract takes any URL,
 * and an echo's comes from a source, so another scheme is never a link.
 */
export function webUrl(url: string): string | undefined {
  const scheme = URL.canParse(url) ? new URL(url).protocol : "";
  return scheme === "https:" || scheme === "http:" ? url : undefined;
}

/** "1 echo", "9 echoes". */
export const echoCountText = (count: number, t: Translate) =>
  t(count === 1 ? "topic.echoes.one" : "topic.echoes.other", { count });
