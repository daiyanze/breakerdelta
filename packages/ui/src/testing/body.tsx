/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { Document, renderDocument } from "../runtime/index.ts";
import { unmarked } from "./html.ts";

export function rawBody(node: JSX.Element): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      {node}
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

export const body = (node: JSX.Element): string => unmarked(rawBody(node));
