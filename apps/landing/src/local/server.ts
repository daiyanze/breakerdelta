import { withBaseline } from "@bd/static-site";
import { type Files, localFiles } from "@bd/static-site/local";
import type { Beat } from "../core/beats.ts";
import { createLanding } from "../core/landing.ts";
import { type BoardReader, createBoardReader, memoryBoardCache } from "../core/live.ts";
import type { Subscribe } from "../core/subscribe.ts";
import { localSubscribe } from "./subscribe.ts";

export interface LocalLandingOptions {
  port: number;
  hostname?: string;
  beats: readonly Beat[];
  files?: Files;
  boards?: BoardReader;
  subscribe?: Subscribe;
}

export interface LocalLanding {
  url: string;
  stop(): Promise<void>;
}

export function startLanding(options: LocalLandingOptions): LocalLanding {
  const landing = createLanding({
    beats: options.beats,
    boards: options.boards ?? localBoards(),
    subscribe: options.subscribe ?? localSubscribe(),
  });
  const files = options.files ?? localFiles();
  const server = Bun.serve({
    port: options.port,
    hostname: options.hostname ?? "127.0.0.1",
    fetch: async (request) => {
      const file = files.serve(request);
      if (file !== null) return withBaseline(await file);
      return landing.fetch(request);
    },
  });
  return {
    url: `http://${server.hostname}:${server.port}`,
    stop: () => server.stop(true),
  };
}

export function localBoards(): BoardReader {
  return createBoardReader({
    reach: () => (request) => fetch(request),
    cache: memoryBoardCache(),
    log: (line) => console.log(line),
  });
}
