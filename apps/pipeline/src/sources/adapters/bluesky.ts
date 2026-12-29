import type { Adapter } from "../adapter.ts";
import { parseFeed } from "../parse.ts";

export const bluesky: Adapter = {
  groupId: "bluesky",
  format: "xml",
  urls: (group) => (group.members ?? []).map((m) => m.url),
  parse: (body) => parseFeed(body, { titleFallback: "description" }),
};
