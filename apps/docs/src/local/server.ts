import { withBaseline } from "@bd/static-site";
import { type Files, localFiles } from "@bd/static-site/local";
import { createDocs } from "../core/docs.ts";

export interface LocalDocsOptions {
  port: number;
  hostname?: string;
  files?: Files;
}

export interface LocalDocs {
  url: string;
  stop(): Promise<void>;
}

export function startDocs(options: LocalDocsOptions): LocalDocs {
  const docs = createDocs();
  const files = options.files ?? localFiles();
  const server = Bun.serve({
    port: options.port,
    hostname: options.hostname ?? "127.0.0.1",
    fetch: async (request) => {
      const file = files.serve(request);
      if (file !== null) return withBaseline(await file);
      return docs.fetch(request);
    },
  });
  return {
    url: `http://${server.hostname}:${server.port}`,
    stop: () => server.stop(true),
  };
}
