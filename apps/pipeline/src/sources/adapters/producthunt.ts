import type { Adapter } from "../adapter.ts";
import { parseFeed } from "../parse.ts";

export const productHunt: Adapter = {
  groupId: "producthunt",
  format: "xml",
  urls: () => ["https://www.producthunt.com/feed"],
  parse: (body) => parseFeed(body),
};
