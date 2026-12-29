import { type Language, LanguageSchema } from "@bd/contracts";
import { z } from "zod";

const LocalizedSchema = z.object(
  Object.fromEntries(LanguageSchema.options.map((lang) => [lang, z.string().trim().min(1)])) as {
    [L in Language]: z.ZodString;
  },
);

const BindingSchema = z.string().regex(/^[A-Z][A-Z0-9_]*$/);

export const BeatSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: LocalizedSchema,
  line: LocalizedSchema,
  origin: z
    .url({ protocol: /^https?$/ })
    .refine(
      (value) => new URL(value).origin === value,
      "an origin: no path, query or trailing slash",
    ),
  bindings: z.object({ site: BindingSchema, subscriptions: BindingSchema }),
  live: z.boolean(),
  mail: z.boolean(),
});
export type Beat = z.infer<typeof BeatSchema>;

export const BeatListSchema = z
  .array(BeatSchema)
  .min(1)
  .superRefine((beats, ctx) => {
    if (!beats.some((b) => b.live)) ctx.addIssue({ code: "custom", message: "no live beat" });
    for (const key of ["slug", "origin"] as const) {
      const seen = new Set<string>();
      for (const beat of beats) {
        if (seen.has(beat[key]))
          ctx.addIssue({ code: "custom", message: `duplicate ${key}: ${beat[key]}` });
        seen.add(beat[key]);
      }
    }
    const bindings = beats.flatMap((b) => [b.bindings.site, b.bindings.subscriptions]);
    if (new Set(bindings).size !== bindings.length) {
      ctx.addIssue({ code: "custom", message: "a binding is named by two beats or twice by one" });
    }
  });

export function parseBeats(raw: unknown): readonly Beat[] {
  const parsed = BeatListSchema.safeParse(raw);
  if (!parsed.success) throw new Error(`invalid beat list: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
}

export const liveBeats = (beats: readonly Beat[]): readonly Beat[] => beats.filter((b) => b.live);

export function withOrigins(
  beats: readonly Beat[],
  origins: Readonly<Record<string, string>>,
): readonly Beat[] {
  return parseBeats(
    beats.map((b) => (origins[b.slug] === undefined ? b : { ...b, origin: origins[b.slug] })),
  );
}

export const BEATS: readonly Beat[] = parseBeats([
  {
    slug: "ai-tech",
    name: { en: "AI and tech", zh: "AI 与科技", "zh-Hant": "AI 與科技", ja: "AI・テック" },
    line: {
      en: "Models, chips, agents and the companies behind them.",
      zh: "模型、芯片、智能体，以及它们背后的公司。",
      "zh-Hant": "模型、晶片、智慧體，以及它們背後的公司。",
      ja: "モデル、半導体、エージェント、そしてそれを作る企業。",
    },
    origin: "https://ai-tech.breakerdelta.com",
    bindings: { site: "AI_TECH_SITE", subscriptions: "AI_TECH_SUBSCRIPTIONS" },
    live: true,
    mail: true,
  },
]);
