import type { Adapter } from "../adapter.ts";
import { parseFeed } from "../parse.ts";

const FEED = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/releases\.atom$/;

export const githubReleases: Adapter = {
  groupId: "gh_releases",
  format: "xml",
  urls: (group) => (group.members ?? []).map((m) => m.url),
  parse(body, url) {
    const repo = FEED.exec(url)?.[1];
    const items = parseFeed(body, { images: false });
    return repo ? items.map((i) => ({ ...i, title: `${repo} ${i.title}` })) : items;
  },
};
