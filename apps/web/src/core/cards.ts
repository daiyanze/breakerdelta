import {
  type ReadQueries,
  type ShareCardData,
  ShareCardKeySchema,
  type SiteMeta,
} from "@bd/contracts";
import type { CardOrientation, ShareCards } from "@bd/ports";
import { cardOrigin, SITE_CARDS } from "./card-path.ts";
import { pathIn } from "./languages.ts";
import { topicPath } from "./pages/topic.tsx";

const CARD = /^\/og\/topic\/([^/]+)\/([a-z]+)-(landscape|tall)\.png$/;
const SITE_CARD = new RegExp(`^/og/site/(${SITE_CARDS.join("|")})/([a-z]+)\\.png$`);

export const isCardPath = (pathname: string) => pathname.startsWith("/og/");

const notFound = () => new Response("not found", { status: 404 });

function keyOf(pathname: string) {
  const topic = CARD.exec(pathname);
  if (topic !== null) {
    const [, slug, lang, orientation] = topic;
    return { key: { kind: "topic", slug, lang }, orientation: orientation as CardOrientation };
  }
  const site = SITE_CARD.exec(pathname);
  if (site === null) return null;
  const [, card, lang] = site;
  return { key: { kind: "site", card, lang }, orientation: "landscape" as const };
}

function pageOf(data: ShareCardData, meta: SiteMeta): string {
  return data.card === "topic"
    ? pathIn(topicPath(data.slug), data.lang, meta)
    : pathIn("/", data.lang, meta);
}

export async function serveCard(
  url: URL,
  queries: ReadQueries,
  meta: SiteMeta,
  cards: ShareCards | null,
): Promise<Response> {
  const named = keyOf(url.pathname);
  const key = ShareCardKeySchema.safeParse(named?.key);
  if (cards === null || named === null || !key.success || !meta.languages.includes(key.data.lang)) {
    return notFound();
  }
  const data = await queries.shareCard(key.data);
  if (data === null || (data.card === "topic") !== (key.data.kind === "topic")) return notFound();
  let png: Uint8Array;
  try {
    png = await cards.card({
      orientation: named.orientation,
      url: cardOrigin(url, meta) + pageOf(data, meta),
      siteName: meta.siteName,
      data,
    });
  } catch (err) {
    console.error(`[site] share card failed: ${err instanceof Error ? err.name : "unknown"}`);
    return new Response("share card unavailable", { status: 503 });
  }
  return new Response(png as Uint8Array<ArrayBuffer>, {
    headers: { "content-type": "image/png", "cache-control": "no-cache" },
  });
}
