import { type Adapter, ParseError } from "../adapter.ts";
import { parseFeed } from "../parse.ts";

const QUERY =
  "https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.CL+OR+cat:cs.LG&sortBy=submittedDate&sortOrder=descending&max_results=100";

const API_ERROR = /^https?:\/\/arxiv\.org\/api\/errors/i;

export const arxiv: Adapter = {
  groupId: "arxiv",
  format: "xml",
  urls: () => [QUERY],
  parse(body) {
    const items = parseFeed(body);
    if (items.some((i) => API_ERROR.test(i.url)))
      throw new ParseError("arxiv: the API sent an error");
    return items;
  },
};
