import type { Adapter } from "../adapter.ts";
import { parseFeed } from "../parse.ts";

function feedGroup(groupId: string): Adapter {
  return {
    groupId,
    format: "xml",
    urls: (group) => (group.members ?? []).map((m) => m.url),
    parse: (body) => parseFeed(body),
  };
}

export const officialBlogs = feedGroup("official_blogs");
export const techMedia = feedGroup("tech_media");
export const aiMedia = feedGroup("ai_media");
export const techBlogs = feedGroup("tech_blogs");
export const makers = feedGroup("makers");

export const googleNews: Adapter = {
  groupId: "google_news",
  format: "xml",
  urls: () => ["https://news.google.com/rss/search?q=AI&hl=en-US&gl=US&ceid=US:en"],
  parse: (body) => parseFeed(body),
};
