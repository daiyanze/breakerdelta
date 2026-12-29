/** @jsxImportSource dicranum */
import type { Child, JSX } from "dicranum/jsx-runtime";
import { jsxAnywhere, renderToString } from "dicranum/server";
import { type CjkLanguage, HTML_LANG, isCjk, preloadedFonts, type Theme } from "../tokens/index.ts";
import { THEME_SCRIPT } from "./theme.ts";

jsxAnywhere();

export const CLIENT = {
  css: "/client/ui.css",
  dicranum: "/client/dicranum.css",
  loader: "/client/loader.js",
  fonts: "/fonts",
} as const;

export const MAIN_ID = "main";

export const cjkFontsHref = (lang: CjkLanguage): string => `/client/fonts-${lang}.css`;

export interface DocumentProps {
  lang: string;
  title: string;
  theme?: Theme;
  sheet?: true;
  head?: Child;
  data?: JsonLd;
  skip?: string;
  children: Child;
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

export type JsonLd = { readonly [key: string]: JsonValue };

export function jsonLd(data: JsonLd): string {
  return JSON.stringify(data).replace(
    /[<>&\u2028\u2029]/g,
    (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}

export function Document(props: DocumentProps): JSX.Element {
  return (
    <html
      lang={HTML_LANG[props.lang] ?? props.lang}
      {...(props.theme === undefined ? {} : { "data-theme": props.theme })}
      data-ui="newspaper"
      {...(props.sheet === true ? { "data-sheet": "" } : {})}
    >
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{props.title}</title>
        <script>{THEME_SCRIPT}</script>
        {preloadedFonts(props.lang).map((f) => (
          <link
            rel="preload"
            href={`${CLIENT.fonts}/${f.file}`}
            as="font"
            type="font/woff2"
            crossorigin="anonymous"
          />
        ))}
        <link rel="stylesheet" href={CLIENT.css} />
        <link rel="stylesheet" href={CLIENT.dicranum} />
        {isCjk(props.lang) ? <link rel="stylesheet" href={cjkFontsHref(props.lang)} /> : null}
        <script type="module" src={CLIENT.loader} />
        {props.head}
        {props.data === undefined ? null : (
          <script type="application/ld+json">{jsonLd(props.data)}</script>
        )}
      </head>
      <body>
        {props.skip === undefined ? null : (
          <a class="skip-link" href={`#${MAIN_ID}`}>
            {props.skip}
          </a>
        )}
        {props.children}
      </body>
    </html>
  );
}

export function renderDocument(document: JSX.Element): string {
  return `<!doctype html>${renderToString(() => document)}`;
}
