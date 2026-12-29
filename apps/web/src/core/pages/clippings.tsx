/** @jsxImportSource dicranum */
import type { Translate } from "../strings/index.ts";

export function webUrl(url: string): string | undefined {
  const scheme = URL.canParse(url) ? new URL(url).protocol : "";
  return scheme === "https:" || scheme === "http:" ? url : undefined;
}

export const echoCountText = (count: number, t: Translate) =>
  t(count === 1 ? "topic.echoes.one" : "topic.echoes.other", { count });
