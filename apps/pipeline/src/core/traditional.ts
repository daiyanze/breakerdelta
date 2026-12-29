import { toTraditional } from "@bd/zh-hant";
import { sql } from "drizzle-orm";
import type { Step } from "./runner.ts";

export const TRADITIONAL_BATCH = 200;

export function withTraditional<T extends { lang: string }>(texts: readonly T[]): T[] {
  const at = texts.findIndex((t) => t.lang === "zh");
  const zh = texts[at];
  if (zh === undefined || texts.some((t) => t.lang === "zh-Hant")) return [...texts];
  const hant = Object.fromEntries(
    Object.entries(zh).map(([key, value]) => [
      key,
      key === "lang" ? "zh-Hant" : typeof value === "string" ? toTraditional(value) : value,
    ]),
  ) as T;
  return [...texts.slice(0, at + 1), hant, ...texts.slice(at + 1)];
}

export interface TraditionalOutput {
  summaries: number;
  corrections: number;
}

export function traditionalStep(): Step {
  return {
    name: "traditional",
    async run(ctx): Promise<TraditionalOutput> {
      const summaries = await ctx.db.values<[string, string, string]>(sql`
        SELECT x.summary_id, x.title, x.body FROM summary_texts x
        WHERE x.lang = 'zh' AND NOT EXISTS (SELECT 1 FROM summary_texts h
          WHERE h.summary_id = x.summary_id AND h.lang = 'zh-Hant')
        ORDER BY x.summary_id LIMIT ${TRADITIONAL_BATCH}`);
      const notes = await ctx.db.values<[string, string]>(sql`
        SELECT x.correction_id, x.text FROM correction_texts x
        WHERE x.lang = 'zh' AND NOT EXISTS (SELECT 1 FROM correction_texts h
          WHERE h.correction_id = x.correction_id AND h.lang = 'zh-Hant')
        ORDER BY x.correction_id LIMIT ${TRADITIONAL_BATCH}`);
      const writes = [
        ...summaries.map(([id, title, body]) =>
          ctx.db.run(sql`INSERT INTO summary_texts (summary_id, lang, title, body)
            VALUES (${id}, 'zh-Hant', ${toTraditional(title)}, ${toTraditional(body)})
            ON CONFLICT DO NOTHING`),
        ),
        ...notes.map(([id, text]) =>
          ctx.db.run(sql`INSERT INTO correction_texts (correction_id, lang, text)
            VALUES (${id}, 'zh-Hant', ${toTraditional(text)})
            ON CONFLICT DO NOTHING`),
        ),
      ];
      const [head, ...rest] = writes;
      if (head) await ctx.db.batch([head, ...rest]);
      return { summaries: summaries.length, corrections: notes.length };
    },
  };
}
