import { echoes } from "@bd/db";
import type { Blobs } from "@bd/ports";
import { and, asc, eq, lte } from "drizzle-orm";
import { userAgent } from "../sources/http.ts";
import { checkImage, imageAddress, refusesImages } from "../sources/image.ts";
import { fetchPage, type PageHead } from "../sources/page.ts";
import type { Step } from "./runner.ts";
import type { SelectOutput } from "./select.ts";
import { readSettings } from "./settings.ts";

export interface EnrichDeps {
  blobs: Blobs;
  fetch: typeof fetch;
  skip?: boolean;
}

export interface EnrichOutput {
  read: { topicId: string; pages: number }[];
  unread: string[];
  noBudget?: string[];
  fetched: number;
  failed: number;
  skipped?: true;
  images?: { kept: number; refused: number; failedCheck: number };
}

export interface Enriched {
  topicId: string;
  pages: { echoId: string; text: string }[];
}

export function enrichKey(slot: string, topicId: string): string {
  return `raw/${slot}/enrich/${topicId}.json`;
}

export async function readEnriched(
  blobs: Blobs,
  slot: string,
  topicId: string,
): Promise<Map<string, string>> {
  const bytes = await blobs.get(enrichKey(slot, topicId));
  if (bytes === null) return new Map();
  const stored = JSON.parse(new TextDecoder().decode(bytes)) as Enriched;
  return new Map(stored.pages.map((p) => [p.echoId, p.text]));
}

export function pickPages(list: readonly { id: string; groupId: string }[], max: number): string[] {
  const seen = new Set<string>();
  const firsts: string[] = [];
  const rest: string[] = [];
  for (const e of list) {
    if (seen.has(e.groupId)) rest.push(e.id);
    else {
      seen.add(e.groupId);
      firsts.push(e.id);
    }
  }
  return [...firsts, ...rest].slice(0, Math.max(0, max));
}

export function enrichStep(deps: EnrichDeps): Step {
  return {
    name: "enrich",
    async run(ctx): Promise<EnrichOutput> {
      const { settings } = await readSettings(ctx.db, ctx.now());
      const output: EnrichOutput = { read: [], unread: [], fetched: 0, failed: 0 };
      if (deps.skip) return { ...output, skipped: true };
      const options = {
        timeoutMs: settings.fetchTimeoutSeconds * 1000,
        userAgent: userAgent(settings.canonicalOrigin),
        maxBytes: settings.enrichPageMaxKB * 1024,
        maxChars: settings.enrichPageMaxChars,
        fetch: deps.fetch,
      };
      const select = ctx.outputs.get("select") as SelectOutput | null | undefined;
      let images: EnrichOutput["images"];
      let checks = settings.newsImageChecksPerRun;
      if (!select) throw new Error(`${ctx.slot}: no select output`);
      for (const { topicId } of select.selected) {
        const offered = await ctx.db
          .select({ id: echoes.id, groupId: echoes.groupId, url: echoes.url })
          .from(echoes)
          .where(and(eq(echoes.topicId, topicId), lte(echoes.firstSlot, ctx.slot)))
          .orderBy(asc(echoes.firstSeenAt), asc(echoes.id));
        const budget = Math.max(0, settings.enrichPagesPerRun - output.fetched);
        const picked = pickPages(offered, Math.min(settings.enrichPagesPerTopic, budget));
        const urls = new Map(offered.map((e) => [e.id, e.url]));
        const results = await Promise.all(
          picked.map(async (echoId) => ({
            echoId,
            result: await fetchPage(urls.get(echoId) ?? "", options),
          })),
        );
        output.fetched += picked.length;
        const pages: Enriched["pages"] = [];
        const groups = new Map(offered.map((e) => [e.id, e.groupId]));
        for (const { echoId, result } of results) {
          if (!result.ok) {
            output.failed++;
            continue;
          }
          pages.push({ echoId, text: result.text });
          const group = groups.get(echoId) ?? "";
          if (settings.newsImages && !settings.newsImagesOffGroups.includes(group)) {
            images ??= { kept: 0, refused: 0, failedCheck: 0 };
            await keepImage(ctx.db, echoId, result.head, images, (url) => {
              if (checks <= 0) return Promise.resolve({ ok: true });
              checks--;
              return checkImage(url, {
                timeoutMs: options.timeoutMs,
                userAgent: options.userAgent,
                fetch: deps.fetch,
              });
            });
          }
        }
        const key = enrichKey(ctx.slot, topicId);
        if (pages.length === 0) {
          await deps.blobs.delete(key);
          output.unread.push(topicId);
          if (budget === 0 && settings.enrichPagesPerTopic > 0 && offered.length > 0)
            output.noBudget = [...(output.noBudget ?? []), topicId];
          continue;
        }
        const stored: Enriched = { topicId, pages };
        await deps.blobs.put(key, JSON.stringify(stored), "application/json");
        output.read.push({ topicId, pages: pages.length });
      }
      return images === undefined ? output : { ...output, images };
    },
  };
}

export async function keepImage(
  db: Parameters<Step["run"]>[0]["db"],
  echoId: string,
  head: PageHead,
  tally: NonNullable<EnrichOutput["images"]>,
  check: (url: string) => Promise<{ ok: boolean }>,
): Promise<void> {
  if (refusesImages(head.robots)) {
    tally.refused++;
    await db
      .update(echoes)
      .set({ imageUrl: null, imageWidth: null, imageHeight: null })
      .where(eq(echoes.id, echoId));
    return;
  }
  const url = imageAddress(head.image, head.url);
  if (url === null) return;
  if (!(await check(url)).ok) {
    tally.failedCheck++;
    return;
  }
  tally.kept++;
  await db
    .update(echoes)
    .set({ imageUrl: url, imageWidth: head.width, imageHeight: head.height })
    .where(eq(echoes.id, echoId));
}
