import { LANGUAGES, pathIn, textFile } from "@bd/static-site";
import type { Beat } from "./beats.ts";
import { DOCS, REPOSITORY } from "./links.ts";

export const LLMS_PATH = "/llms.txt";
export const AI_CATALOG_PATH = "/.well-known/ai-catalog.json";

export const AGENT_LINK_HEADER = [
  `<${LLMS_PATH}>; rel="alternate"; type="text/markdown"`,
  `<${AI_CATALOG_PATH}>; rel="ai-catalog"; type="application/ai-catalog+json"`,
].join(", ");

export function serveLlms(url: URL, beats: readonly Beat[]): Response {
  const live = beats.filter((b) => b.live);
  const body = [
    "# Breaker Delta",
    "",
    "> Finds waves in the news: stories that enough independent sources carry at once. Each beat is a site on one subject; wave detection, height and rank are computed by code, and summaries cite sources by their own items. Open source: run your own.",
    "",
    "## Beats",
    "",
    ...live.flatMap((b) => [
      `- [${b.name.en}](${b.origin}/): ${b.line.en}`,
      `  - [llms.txt](${b.origin}/llms.txt), [MCP server](${b.origin}/mcp) (read-only, no key), [OpenAPI](${b.origin}/openapi.json), [Atom feed](${b.origin}/feed.xml)`,
    ]),
    "",
    "## Docs",
    "",
    `- [Docs](${DOCS}/): reading a beat, its API and MCP server, running your own`,
    `- [Docs for agents](${DOCS}/llms.txt): every page as Markdown`,
    `- [Source code](${REPOSITORY}): Apache-2.0`,
    "",
    `This page in other languages: ${LANGUAGES.filter((l) => l !== "en")
      .map((l) => url.origin + pathIn("/", l))
      .join(", ")}`,
    "",
  ].join("\n");
  return textFile(body, "text/markdown");
}

export function serveAiCatalog(url: URL, beats: readonly Beat[]): Response {
  const id = (name: string) => `urn:air:${url.hostname}:${name}`;
  const catalog = {
    specVersion: "1.0",
    host: { displayName: "Breaker Delta", documentationUrl: `${DOCS}/` },
    entries: [
      ...beats
        .filter((b) => b.live)
        .map((b) => ({
          identifier: id(`catalog:${b.slug}`),
          displayName: b.name.en,
          type: "application/ai-catalog+json",
          url: `${b.origin}${AI_CATALOG_PATH}`,
          description: b.line.en,
        })),
      {
        identifier: id("docs:llms"),
        displayName: "Breaker Delta docs",
        type: "text/markdown",
        url: `${DOCS}/llms.txt`,
        description: "Every page of the docs as Markdown.",
      },
    ],
  };
  return textFile(`${JSON.stringify(catalog, null, 2)}\n`, "application/ai-catalog+json");
}
