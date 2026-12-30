/** @jsxImportSource dicranum */

import { LANGUAGE_TAGS, type Language } from "@bd/contracts";
import { alternates, pathIn } from "@bd/static-site";
import type { JsonLd } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import { AI_CATALOG_PATH, LLMS_PATH } from "../files.ts";
import { LANDING } from "../links.ts";

export const ICON_LINKS = [
  { rel: "icon", href: "/icons/favicon.svg", type: "image/svg+xml" },
  { rel: "icon", href: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
  { rel: "icon", href: "/icons/favicon-16.png", sizes: "16x16", type: "image/png" },
  { rel: "apple-touch-icon", href: "/icons/apple-touch-icon.png" },
  { rel: "manifest", href: "/icons/manifest.webmanifest" },
] as const;

export interface LandingMeta {
  title: string;
  description: string;
}

export function landingHead(
  path: string,
  lang: Language,
  origin: string,
  meta: LandingMeta,
): JSX.Element {
  const url = LANDING + pathIn(path, lang);
  return (
    <>
      {origin === LANDING ? null : <meta name="robots" content="noindex" />}
      <link rel="canonical" href={url} />
      <meta name="description" content={meta.description} />
      <meta property="og:title" content={meta.title} />
      <meta property="og:description" content={meta.description} />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={url} />
      <meta property="og:site_name" content="Breaker Delta" />
      <meta name="twitter:card" content="summary" />
      {ICON_LINKS.map((link) => (
        <link {...link} />
      ))}
      {alternates(path, LANDING).map((l) => (
        <link rel="alternate" hreflang={l.hreflang} href={l.href} />
      ))}
      <link rel="alternate" type="text/markdown" title="llms.txt" href={LLMS_PATH} />
      <link rel="ai-catalog" type="application/ai-catalog+json" href={AI_CATALOG_PATH} />
    </>
  );
}

export function landingData(path: string, lang: Language, meta: LandingMeta): JsonLd {
  const url = LANDING + pathIn(path, lang);
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${LANDING}/#website`,
    name: "Breaker Delta",
    url,
    headline: meta.title,
    description: meta.description,
    inLanguage: LANGUAGE_TAGS[lang],
  };
}
