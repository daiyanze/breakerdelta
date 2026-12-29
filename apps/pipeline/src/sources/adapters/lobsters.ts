import { type Adapter, ParseError, type SourceItem } from "../adapter.ts";
import { cleanText, isWebUrl, parseDate, parseJson } from "../parse.ts";

const HOTTEST = "https://lobste.rs/hottest.json";

function story(v: unknown): SourceItem | null {
  if (typeof v !== "object" || v === null) return null;
  const s = v as Record<string, unknown>;
  const url = cleanText(s.url) || cleanText(s.comments_url);
  const title = cleanText(s.title);
  if (!isWebUrl(url) || title === "") return null;
  return {
    url,
    title,
    publishedAt: parseDate(s.created_at),
    heat: typeof s.score === "number" && Number.isFinite(s.score) ? s.score : null,
  };
}

export const lobsters: Adapter = {
  groupId: "lobsters",
  format: "json",
  urls: () => [HOTTEST],
  parse(body) {
    const data = parseJson(body);
    if (!Array.isArray(data)) throw new ParseError("lobsters: expected an array of stories");
    return data.map(story).filter((i): i is SourceItem => i !== null);
  },
};
