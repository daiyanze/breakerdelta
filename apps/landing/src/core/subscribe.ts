import type { Language } from "@bd/contracts";
import type { Beat } from "./beats.ts";

export const SIGNUP_PATH = "/signup";

export interface SubscribeAsk {
  email: string;
  lang: Language;
  client: string;
  trap: string;
  since: number | null;
}

export type SubscribeOutcome = "sent" | "invalid" | "refused" | null;

export type Subscribe = (beat: Beat, ask: SubscribeAsk) => Promise<SubscribeOutcome>;

export const mailBeats = (beats: readonly Beat[]): readonly Beat[] =>
  beats.filter((b) => b.live && b.mail);

export interface SignupResult {
  outcome: "sent" | "invalid" | "failed";
  value: string;
  beat: string;
  status: number;
}

const field = (form: FormData | null, name: string): string => {
  const value = form?.get(name);
  return typeof value === "string" ? value : "";
};

const clientOf = (request: Request): string => request.headers.get("cf-connecting-ip") ?? "local";

export async function signup(
  request: Request,
  lang: Language,
  beats: readonly Beat[],
  subscribe: Subscribe | undefined,
): Promise<SignupResult | Response> {
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== new URL(request.url).origin) {
    return new Response("refused: a form of another site\n", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  }
  const form = await request.formData().catch(() => null);
  const email = field(form, "email");
  const choices = mailBeats(beats);
  const asked = field(form, "beat");
  const beat = asked === "" ? choices[0] : choices.find((b) => b.slug === asked);
  if (beat === undefined) {
    return { outcome: "failed", value: email, beat: asked, status: asked === "" ? 503 : 400 };
  }
  const since = Number.parseInt(field(form, "since"), 10);
  const outcome =
    subscribe === undefined
      ? null
      : await subscribe(beat, {
          email,
          lang,
          client: clientOf(request),
          trap: field(form, "website"),
          since: Number.isFinite(since) ? since : null,
        }).catch((err: unknown) => {
          console.warn(
            `[landing] ${beat.slug} subscribe: error ${(err as Error)?.name ?? "unknown"}`,
          );
          return null;
        });
  if (outcome === "sent") return { outcome, value: email.trim(), beat: beat.slug, status: 200 };
  if (outcome === "invalid") return { outcome, value: email, beat: beat.slug, status: 400 };
  return { outcome: "failed", value: email, beat: beat.slug, status: outcome === null ? 503 : 429 };
}
