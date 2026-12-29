import type { Beat } from "../core/beats.ts";
import { pathIn } from "../core/languages.ts";
import type { Subscribe, SubscribeOutcome } from "../core/subscribe.ts";

export const SITE_SUBSCRIBE_PATH = "/subscribe";
export const SUBSCRIBE_TIMEOUT_MS = 10_000;

export function localSubscribe(
  send: (request: Request) => Promise<Response> = fetch,
  timeoutMs = SUBSCRIBE_TIMEOUT_MS,
): Subscribe {
  return async (beat: Beat, ask) => {
    if (!isLocal(beat.origin)) return null;
    const body = new URLSearchParams({ email: ask.email, website: ask.trap });
    if (ask.since !== null) body.set("since", String(ask.since));
    const res = await send(
      new Request(beat.origin + pathIn(SITE_SUBSCRIBE_PATH, ask.lang), {
        method: "POST",
        body,
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
      }),
    ).catch(() => null);
    if (res === null) return null;
    void res.body?.cancel().catch(() => {});
    return outcomeOf(res.status);
  };
}

export function outcomeOf(status: number): SubscribeOutcome {
  if (status === 200) return "sent";
  if (status === 400) return "invalid";
  if (status === 429) return "refused";
  return null;
}

const LOCAL_HOSTS: ReadonlySet<string> = new Set(["localhost", "127.0.0.1", "[::1]"]);

export const isLocal = (origin: string): boolean => LOCAL_HOSTS.has(new URL(origin).hostname);
