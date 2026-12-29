/** @jsxImportSource dicranum */
import { LANGUAGE_TAGS, type SiteMeta } from "@bd/contracts";
import { LanguageMenu } from "@bd/ui/patterns";
import type { JsonLd, JsonValue } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import { CARD_SIZE, cardOrigin, type SiteCardName, siteCardPath } from "../card-path.ts";
import { AGENT_LINKS, FEED_PATH } from "../files.ts";
import { ICON_LINKS } from "../icon.ts";
import { alternates, locate, pathIn } from "../languages.ts";
import type { RouteContext } from "../routes.ts";
import { LANGUAGE_NAMES, translator } from "../strings/index.ts";
import { SEARCH_PATH } from "./search.tsx";

export function siteHead(
  languages: readonly { hreflang: string; href: string }[] = [],
  index = false,
): JSX.Element {
  return (
    <>
      {index ? null : <meta name="robots" content="noindex" />}
      {ICON_LINKS.map((link) => (
        <link {...link} />
      ))}
      {languages.map((l) => (
        <link rel="alternate" hreflang={l.hreflang} href={l.href} />
      ))}
      {AGENT_LINKS.map((l) => (
        <link rel={l.rel} type={l.type} title={l.title} href={l.href} />
      ))}
    </>
  );
}

const FRONT_SECTIONS = ["", "edition", "sources", "data", "search"];

export function siteCardOf(path: string): SiteCardName {
  return FRONT_SECTIONS.includes(path.split("/")[1] ?? "") ? "front" : "about";
}

function cardHead(href: string): JSX.Element {
  const { width, height } = CARD_SIZE.landscape;
  return (
    <>
      <meta property="og:image" content={href} />
      <meta property="og:image:type" content="image/png" />
      <meta property="og:image:width" content={String(width)} />
      <meta property="og:image:height" content={String(height)} />
      <meta name="twitter:card" content="summary_large_image" />
    </>
  );
}

export type SchemaNode = { readonly "@type": string; readonly [key: string]: JsonValue };

export interface PageMeta {
  title: string;
  description: string;
  type?: "website" | "article";
  card?: string | undefined;
  node?: SchemaNode;
  index?: false;
}

export function indexable(
  url: URL,
  meta: Pick<SiteMeta, "canonicalOrigin">,
  page: Pick<PageMeta, "index">,
): boolean {
  return page.index !== false && meta.canonicalOrigin !== "" && url.origin === meta.canonicalOrigin;
}

export const organizationId = (base: string) => `${base}/#organization`;

export const siteBase = (url: URL, meta: Pick<SiteMeta, "canonicalOrigin">) =>
  meta.canonicalOrigin || url.origin;

function structuredData(
  base: string,
  ctx: Pick<RouteContext, "url" | "lang">,
  meta: Pick<SiteMeta, "languages" | "defaultLanguage" | "siteName"> &
    Partial<Pick<SiteMeta, "sourceRepository">>,
  page: PageMeta,
  url: string,
  image: string | null,
  front: boolean,
): JsonLd {
  const origin = base;
  const home = origin + pathIn("/", ctx.lang, meta);
  const repository = meta.sourceRepository ?? "";
  const organization: SchemaNode = {
    "@type": "Organization",
    "@id": organizationId(origin),
    name: meta.siteName,
    url: home,
    logo: `${origin}/icons/icon-512.png`,
    ...(repository === "" ? {} : { sameAs: [repository] }),
  };
  const site: SchemaNode = {
    "@type": "WebSite",
    "@id": `${origin}/#website`,
    name: meta.siteName,
    url: home,
    inLanguage: meta.languages.map((l) => LANGUAGE_TAGS[l]),
    publisher: { "@id": organizationId(origin) },
    ...(front
      ? {
          potentialAction: {
            "@type": "SearchAction",
            target: `${origin + pathIn(SEARCH_PATH, ctx.lang, meta)}?q={query}`,
            "query-input": "required name=query",
          },
        }
      : {}),
  };
  const node: SchemaNode = {
    "@type": "WebPage",
    ...page.node,
    "@id": url,
    url,
    name: page.title,
    description: page.description,
    inLanguage: LANGUAGE_TAGS[ctx.lang],
    isPartOf: { "@id": `${origin}/#website` },
    ...(image === null ? {} : { image }),
  };
  return { "@context": "https://schema.org", "@graph": [site, node, organization] };
}

export function pageLanguages(
  ctx: Pick<RouteContext, "url" | "lang"> & Partial<Pick<RouteContext, "cards">>,
  meta: Pick<SiteMeta, "languages" | "defaultLanguage" | "siteName" | "canonicalOrigin"> &
    Partial<Pick<SiteMeta, "sourceRepository">>,
  page: PageMeta,
): { head: JSX.Element; menu: JSX.Element | null; data: JsonLd } {
  const at = locate(ctx.url.pathname, meta);
  const path = (at.kind === "page" ? at.path : at.location) + ctx.url.search;
  const image =
    ctx.cards === true
      ? cardOrigin(ctx.url, meta) +
        (page.card ?? siteCardPath(siteCardOf(at.kind === "page" ? at.path : "/"), ctx.lang))
      : null;
  const base = siteBase(ctx.url, meta);
  const url = base + ctx.url.pathname;
  const front = at.kind === "page" && at.path === "/";
  const head = (
    <>
      {siteHead(alternates(path, base, meta), indexable(ctx.url, meta, page))}
      {page.index === false || meta.canonicalOrigin === "" ? null : (
        <link rel="canonical" href={url} />
      )}
      <link
        rel="alternate"
        type="application/atom+xml"
        title={translator(ctx.lang)("changes.filter.wave_formed")}
        href={pathIn(FEED_PATH, ctx.lang, meta)}
      />
      <meta name="description" content={page.description} />
      {image === null ? <meta name="twitter:card" content="summary" /> : cardHead(image)}
      <meta property="og:title" content={page.title} />
      <meta property="og:description" content={page.description} />
      <meta property="og:type" content={page.type ?? "website"} />
      <meta property="og:url" content={url} />
      <meta property="og:site_name" content={meta.siteName} />
    </>
  );
  const data = structuredData(base, ctx, meta, page, url, image, front);
  if (meta.languages.length < 2) return { head, menu: null, data };
  const t = translator(ctx.lang);
  const menu = (
    <LanguageMenu
      label={t("language.menu", { language: LANGUAGE_NAMES[ctx.lang] })}
      links={meta.languages.map((lang) => ({
        href: pathIn(path, lang, meta),
        lang: LANGUAGE_TAGS[lang],
        name: LANGUAGE_NAMES[lang],
        current: lang === ctx.lang,
      }))}
    />
  );
  return { head, menu, data };
}
