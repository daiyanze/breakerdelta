import type { LaunchGroup } from "./launch-groups.ts";

export interface SourceItem {
  url: string;
  title: string;
  publishedAt: number | null;
  heat: number | null;
  image?: string;
}

export interface Adapter {
  groupId: string;
  format: "json" | "xml";
  urls(group: LaunchGroup, now: number): readonly string[];
  parse(body: string, url: string): SourceItem[];
}

export class ParseError extends Error {
  override name = "ParseError";
}
