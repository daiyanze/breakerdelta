import type { Adapter } from "../adapter.ts";
import { parseFeed } from "../parse.ts";

export const stackExchange: Adapter = {
  groupId: "stackexchange",
  format: "xml",
  urls: () => ["https://stackexchange.com/feeds/questions"],
  parse: (body) => parseFeed(body, { heat: "re:rank" }),
};
