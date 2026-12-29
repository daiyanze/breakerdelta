/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument } from "../runtime/index.ts";
import { unmarked } from "./html.ts";

/** What a page writes inside `<body>` for `node`, with the comments that mark an island's live parts. */
export function rawBody(node: JSX.Element): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      {node}
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

/** The same without those comments, for a test that reads it as the reader does. */
export const body = (node: JSX.Element): string => unmarked(rawBody(node));
