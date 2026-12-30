import { basename, join } from "node:path";
import { cjkFontsCss, dicranumCss, uiCss } from "../styles/index.ts";
import { CJK_LANGUAGES } from "../tokens/index.ts";

export interface ClientFile {
  path: string;
  type: "text/css; charset=utf-8" | "text/javascript; charset=utf-8";
  body: Uint8Array<ArrayBuffer>;
}

const SRC = join(import.meta.dir, "..");
export const LOADER = join(SRC, "runtime", "loader.ts");
const ISLAND_FILE = /^([A-Z][A-Za-z0-9]*)\.island\.tsx$/;

export async function islandFiles(): Promise<string[]> {
  const found: string[] = [];
  for await (const path of new Bun.Glob("**/*.island.tsx").scan({ cwd: SRC, absolute: true })) {
    if (!ISLAND_FILE.test(basename(path))) {
      throw new Error(`an island's file name is <Name>.island.tsx, letters and digits: ${path}`);
    }
    found.push(path);
  }
  return found.sort();
}

async function scripts(): Promise<ClientFile[]> {
  const result = await Bun.build({
    entrypoints: [LOADER, ...(await islandFiles())],
    root: join(SRC, ".."),
    target: "browser",
    format: "esm",
    splitting: true,
    modulePreload: false,
    minify: true,
    conditions: ["production"],
    naming: { entry: "[name].[ext]", chunk: "chunk-[hash].[ext]" },
  });
  if (!result.success) {
    throw new AggregateError(result.logs, "the client build failed");
  }
  const texts = new Map<string, string>();
  for (const output of result.outputs) {
    texts.set(output.path.replace(/^\.\//, ""), await output.text());
  }
  return [...renameChunks(texts)]
    .map(([path, text]) => ({
      path,
      type: "text/javascript; charset=utf-8" as const,
      body: new TextEncoder().encode(text),
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

const CHUNK = /^chunk-([a-z0-9]+)\.js$/;

function renameChunks(texts: Map<string, string>): Map<string, string> {
  const pending = new Set<string>();
  for (const path of texts.keys()) {
    const id = CHUNK.exec(path)?.[1];
    if (id !== undefined) pending.add(id);
  }
  let out = texts;
  while (pending.size > 0) {
    const chunkText = (id: string) => out.get(`chunk-${id}.js`) ?? "";
    const next = [...pending].find((id) =>
      [...pending].every((other) => other === id || !chunkText(id).includes(other)),
    );
    if (next === undefined) throw new Error("the client chunks import each other in a cycle");
    const fresh = Bun.hash(chunkText(next)).toString(36).padStart(13, "0").slice(-8);
    out = new Map(
      [...out].map(([path, text]) => [path.replaceAll(next, fresh), text.replaceAll(next, fresh)]),
    );
    pending.delete(next);
  }
  return out;
}

export async function buildClient(): Promise<readonly ClientFile[]> {
  return [
    { path: "ui.css", type: "text/css; charset=utf-8", body: new TextEncoder().encode(uiCss()) },
    {
      path: "dicranum.css",
      type: "text/css; charset=utf-8",
      body: new TextEncoder().encode(dicranumCss()),
    },
    ...CJK_LANGUAGES.map((lang) => ({
      path: `fonts-${lang}.css`,
      type: "text/css; charset=utf-8" as const,
      body: new TextEncoder().encode(cjkFontsCss(lang)),
    })),
    ...(await scripts()),
  ];
}
