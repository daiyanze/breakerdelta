import type { ShareCardRequest } from "@bd/ports";
import { cardSvg } from "../src/cards/layout.ts";
import { parseRequest } from "../src/cards/request.ts";
import { siteCardSvg } from "../src/cards/site.ts";
import { engine } from "../src/local/cards.ts";

const requests = JSON.parse(await Bun.stdin.text()) as ShareCardRequest[];
const made = await engine();
for (const request of requests) {
  const parsed = parseRequest(request);
  if (parsed.kind === "site") await siteCardSvg(made, parsed.card);
  else await cardSvg(made, parsed.card);
}
console.log(requests.length);
