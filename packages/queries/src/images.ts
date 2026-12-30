import type { Image, Settings } from "@bd/contracts";
import { sql } from "drizzle-orm";
import { among, type QueryContext } from "./context.ts";

export interface ImageRow {
  id: string;
  groupId: string;
  url: string;
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
}

type ImageSettings = Pick<Settings, "newsImages" | "newsImagesOffGroups">;

export function creditHost(url: string): string | null {
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return host === "" ? null : host;
  } catch {
    return null;
  }
}

const positive = (n: number | null) => (n !== null && Number.isInteger(n) && n > 0 ? n : null);

export function echoImage(row: ImageRow, settings: ImageSettings): Image | null {
  if (!settings.newsImages || row.imageUrl === null) return null;
  if (settings.newsImagesOffGroups.includes(row.groupId)) return null;
  if (!row.imageUrl.startsWith("https://")) return null;
  const host = creditHost(row.url);
  if (host === null || !/^https?:\/\//.test(row.url)) return null;
  return {
    url: row.imageUrl,
    host,
    echoId: row.id,
    echoUrl: row.url,
    width: positive(row.imageWidth),
    height: positive(row.imageHeight),
  };
}

export async function hiddenImages(
  ctx: QueryContext,
  topicIds: readonly string[],
): Promise<Set<string>> {
  if (topicIds.length === 0) return new Set();
  const rows = await ctx.db.values<[string, number]>(sql`
    SELECT h.topic_id, h.hidden FROM image_hides h
    WHERE h.topic_id IN ${among(topicIds)}
      AND h.id = (SELECT x.id FROM image_hides x WHERE x.topic_id = h.topic_id
        ORDER BY x.at DESC, x.id DESC LIMIT 1)`);
  return new Set(rows.filter(([, hidden]) => hidden === 1).map(([id]) => id));
}

export async function waveImages(
  ctx: QueryContext,
  slot: string,
  topicIds: readonly string[],
): Promise<Map<string, Image>> {
  const out = new Map<string, Image>();
  const settings = await ctx.settings();
  if (!settings.newsImages || topicIds.length === 0) return out;
  type Row = [string, string, string, string, string | null, number | null, number | null];
  const [rows, hidden] = await Promise.all([
    ctx.db.values<Row>(sql`
      SELECT e.topic_id, e.id, e.group_id, e.url, e.image_url, e.image_width, e.image_height
      FROM echoes e
      WHERE e.topic_id IN ${among(topicIds)} AND e.first_slot <= ${slot}
      ORDER BY e.topic_id, e.first_seen_at, e.id`),
    hiddenImages(ctx, topicIds),
  ]);
  const byTopic = new Map<string, ImageRow[]>();
  for (const [topicId, id, groupId, url, imageUrl, imageWidth, imageHeight] of rows) {
    const list = byTopic.get(topicId) ?? [];
    list.push({ id, groupId, url, imageUrl, imageWidth, imageHeight });
    byTopic.set(topicId, list);
  }
  for (const [topicId, list] of byTopic) {
    if (hidden.has(topicId)) continue;
    const origin = list[0]?.groupId;
    const ordered = [
      ...list.filter((r) => r.groupId === origin),
      ...list.filter((r) => r.groupId !== origin),
    ];
    for (const row of ordered) {
      const image = echoImage(row, settings);
      if (image !== null) {
        out.set(topicId, image);
        break;
      }
    }
  }
  return out;
}
