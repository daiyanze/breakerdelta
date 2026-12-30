import { XMLParser } from "fast-xml-parser";
import { ParseError, type SourceItem } from "./adapter.ts";

export function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    throw new ParseError("body is not JSON");
  }
}

export function records(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (v): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v),
  );
}

export function parseDate(value: unknown): number | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const ms = Date.parse(value.trim());
  return Number.isNaN(ms) ? null : ms;
}

export function cleanText(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

const xml = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  removeNSPrefix: false,
  htmlEntities: true,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: false,
  isArray: (name) => name === "item" || name === "entry" || name === "link",
});

type Node = Record<string, unknown>;

const isNode = (v: unknown): v is Node => typeof v === "object" && v !== null && !Array.isArray(v);

function textOf(v: unknown): string {
  if (Array.isArray(v)) return textOf(v[0]);
  if (isNode(v)) return cleanText(v["#text"]);
  return cleanText(v);
}

function list(v: unknown): Node[] {
  return Array.isArray(v) ? v.filter(isNode) : [];
}

export function isWebUrl(s: string): boolean {
  if (!/^https?:\/\//i.test(s)) return false;
  try {
    new URL(s);
    return true;
  } catch {
    return false;
  }
}

export function count(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && /^\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

export function pageUrl(origin: string, path: string): string {
  if (path === "" || path.includes("//") || path.includes("\\")) return "";
  try {
    const url = new URL(path.startsWith("/") ? path : `/${path}`, origin);
    return url.origin === origin ? url.href : "";
  } catch {
    return "";
  }
}

export interface FeedFields {
  titleFallback?: string;
  heat?: string;
  images?: boolean;
}

function nodes(v: unknown): Node[] {
  if (Array.isArray(v)) return v.filter(isNode);
  return isNode(v) ? [v] : [];
}

const isImageType = (type: unknown) => typeof type === "string" && /^image\//i.test(type.trim());

export function feedImage(n: Node): string {
  const groups = nodes(n["media:group"]);
  const thumbs = [n, ...groups].flatMap((g) => nodes(g["media:thumbnail"]));
  const contents = [n, ...groups]
    .flatMap((g) => nodes(g["media:content"]))
    .filter((c) => c["@_medium"] === "image" || isImageType(c["@_type"]));
  const enclosures = nodes(n.enclosure).filter((e) => isImageType(e["@_type"]));
  const links = list(n.link).filter((l) => l["@_rel"] === "enclosure" && isImageType(l["@_type"]));
  for (const c of thumbs.concat(contents, enclosures)) {
    const url = cleanText(c["@_url"]);
    if (url !== "") return url;
  }
  for (const l of links) {
    const href = cleanText(l["@_href"]);
    if (href !== "") return href;
  }
  return "";
}

function item(n: Node, url: string, date: unknown, fields: FeedFields): SourceItem | null {
  let title = textOf(n.title);
  if (title === "" && fields.titleFallback) title = textOf(n[fields.titleFallback]);
  if (!isWebUrl(url) || title === "") return null;
  const heat = fields.heat ? count(textOf(n[fields.heat])) : null;
  const image = fields.images === false ? "" : feedImage(n);
  return {
    url,
    title,
    publishedAt: parseDate(textOf(date)),
    heat,
    ...(image === "" ? {} : { image }),
  };
}

function rssItem(n: Node, fields: FeedFields): SourceItem | null {
  let url = textOf(n.link);
  const guid = n.guid;
  if (url === "" && isNode(guid) && guid["@_isPermaLink"] !== "false") url = textOf(guid);
  if (url === "" && typeof guid === "string") url = cleanText(guid);
  return item(n, url, n.pubDate ?? n["dc:date"], fields);
}

function atomEntry(n: Node, fields: FeedFields): SourceItem | null {
  const links = list(n.link);
  const link = links.find((l) => (l["@_rel"] ?? "alternate") === "alternate");
  const url = cleanText(link?.["@_href"]);
  return item(n, url, n.published ?? n.updated, fields);
}

export function parseFeed(body: string, fields: FeedFields = {}): SourceItem[] {
  let doc: unknown;
  try {
    doc = xml.parse(body);
  } catch {
    throw new ParseError("body is not XML");
  }
  if (!isNode(doc)) throw new ParseError("body is not XML");
  let items: (SourceItem | null)[];
  if (isNode(doc.rss)) {
    const channel = doc.rss.channel;
    items = list(isNode(channel) ? channel.item : undefined).map((n) => rssItem(n, fields));
  } else if (isNode(doc["rdf:RDF"])) {
    items = list(doc["rdf:RDF"].item).map((n) => rssItem(n, fields));
  } else if (isNode(doc.feed)) {
    items = list(doc.feed.entry).map((n) => atomEntry(n, fields));
  } else if (doc.feed === "") {
    items = [];
  } else {
    throw new ParseError("not an RSS, RDF or Atom feed");
  }
  return items.filter((i): i is SourceItem => i !== null);
}
