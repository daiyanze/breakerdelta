import { LANGUAGE_TAGS, type ShareCardData, ShareCardDataSchema } from "@bd/contracts";
import type { CardOrientation, ShareCardRequest } from "@bd/ports";

export interface Card {
  orientation: CardOrientation;
  data: Extract<ShareCardData, { card: "topic" }>;
  url: string;
  siteName: string;
}

export type SiteData = Exclude<ShareCardData, { card: "topic" }>;

export interface SiteCard {
  data: SiteData;
  url: string;
  siteName: string;
}

export type AnyCard = { kind: "topic"; card: Card } | { kind: "site"; card: SiteCard };

export class CardRequestError extends Error {
  override name = "CardRequestError";
}

const MAX_SLUG = 200;
export const MAX_HEADLINE = 800;
const MAX_NAME = 60;
export const MAX_TOP_HEADLINE = 200;

const MAX_CLUSTER = 4;

export function plain(text: string, max: number): string {
  const line = text
    .slice(0, 4 * max)
    .normalize("NFC")
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, " ")
    .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "");
  const segments = new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(line);
  const safe = [...segments]
    .map(({ segment }) => ([...segment].length > MAX_CLUSTER ? " " : segment))
    .join("")
    .replace(/\s+/g, " ")
    .trim();
  const characters = [...safe];
  return characters.length <= max ? safe : `${characters.slice(0, max).join("")}…`;
}

function parseUrl(value: unknown, data: Card["data"]): string {
  const url = typeof value === "string" ? URL.parse(value) : null;
  if (url === null || (url.protocol !== "https:" && url.protocol !== "http:")) {
    throw new CardRequestError("url");
  }
  const path = `/topic/${data.slug}`;
  const isTopic = url.pathname === path || url.pathname === `/${prefixOf(data.lang)}${path}`;
  const bare = url.username === "" && url.password === "" && url.search === "" && url.hash === "";
  if (!isTopic || !bare) throw new CardRequestError("url");
  return url.href;
}

function parseCommon(request: ShareCardRequest): {
  orientation: CardOrientation;
  siteName: string;
  data: ShareCardData;
} {
  const { orientation, siteName } = request;
  if (orientation !== "landscape" && orientation !== "tall") {
    throw new CardRequestError("orientation");
  }
  if (typeof siteName !== "string" || plain(siteName, MAX_NAME) === "") {
    throw new CardRequestError("siteName");
  }
  const parsed = ShareCardDataSchema.safeParse(request.data);
  if (!parsed.success) throw new CardRequestError("data");
  return { orientation, siteName: plain(siteName, MAX_NAME), data: parsed.data };
}

const EDITION_LABEL = /^\d{2}:\d{2}$/;

export function parseCard(request: ShareCardRequest): Card {
  const { orientation, siteName, data } = parseCommon(request);
  if (data.card !== "topic") throw new CardRequestError("data");
  if (data.slug.length > MAX_SLUG) throw new CardRequestError("slug");
  if (!EDITION_LABEL.test(data.edition.label)) throw new CardRequestError("edition");
  const text = plain(data.headline.text, MAX_HEADLINE);
  return {
    orientation,
    data: { ...data, headline: { ...data.headline, text } },
    url: parseUrl(request.url, data),
    siteName,
  };
}

const prefixOf = (lang: ShareCardData["lang"]) => LANGUAGE_TAGS[lang].toLowerCase();

function parseSiteUrl(value: unknown, lang: ShareCardData["lang"]): string {
  const url = typeof value === "string" ? URL.parse(value) : null;
  if (url === null || (url.protocol !== "https:" && url.protocol !== "http:")) {
    throw new CardRequestError("url");
  }
  const front = ["/", `/${prefixOf(lang)}`, `/${prefixOf(lang)}/`].includes(url.pathname);
  const bare = url.username === "" && url.password === "" && url.search === "" && url.hash === "";
  if (!front || !bare) throw new CardRequestError("url");
  return url.href;
}

export function parseSiteCard(request: ShareCardRequest): SiteCard {
  const { orientation, siteName, data } = parseCommon(request);
  if (data.card === "topic") throw new CardRequestError("data");
  if (orientation !== "landscape") throw new CardRequestError("orientation");
  const url = parseSiteUrl(request.url, data.lang);
  if (data.card !== "front") return { data, url, siteName };
  if (data.edition !== null && !EDITION_LABEL.test(data.edition.label)) {
    throw new CardRequestError("edition");
  }
  const top = data.top.map((row) => ({
    ...row,
    headline: { ...row.headline, text: plain(row.headline.text, MAX_TOP_HEADLINE) },
  }));
  return { data: { ...data, top }, url, siteName };
}

export function parseRequest(request: ShareCardRequest): AnyCard {
  const { data } = parseCommon(request);
  return data.card === "topic"
    ? { kind: "topic", card: parseCard(request) }
    : { kind: "site", card: parseSiteCard(request) };
}

export function siteCardKey({ data }: SiteCard): string {
  return `og/site/${data.card}/${data.lang}.png`;
}

export function cardKey({ data, orientation }: Card): string {
  return `og/topic/${data.slug}/${data.lang}-${orientation}.png`;
}

export async function cardStamp(card: Card): Promise<string> {
  const { data } = card;
  const text = JSON.stringify([
    card.orientation,
    card.url,
    card.siteName,
    data.lang,
    data.edition.label,
    data.edition.day,
    data.rank,
    data.state,
    data.headline.lang,
    data.headline.text,
    data.height,
    data.sourceCount,
    data.echoCount,
  ]);
  return `${data.edition.slot} ${await sha256(text)}`;
}

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return [...hash].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function siteCardStamp(card: SiteCard): Promise<string> {
  const { data } = card;
  const host = data.card === "about" ? new URL(card.url).host : null;
  const text = JSON.stringify([card.siteName, host, data]);
  const slot = data.card === "front" ? (data.edition?.slot ?? "-") : "-";
  return `${slot} ${await sha256(text)}`;
}
