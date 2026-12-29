import type { Beat } from "../core/beats.ts";
import type { Subscribe, SubscribeAsk } from "../core/subscribe.ts";

export interface SubscribeBinding {
  subscribe(request: SubscribeAsk): Promise<{ kind: "sent" | "invalid" | "refused" }>;
}

export type SubscriptionBindings = Readonly<Record<string, unknown>>;

const isBinding = (value: unknown): value is SubscribeBinding =>
  typeof value === "object" &&
  value !== null &&
  typeof (value as { subscribe?: unknown }).subscribe === "function";

export function cloudflareSubscribe(env: SubscriptionBindings): Subscribe {
  return async (beat: Beat, ask) => {
    const binding = env[beat.bindings.subscriptions];
    if (!isBinding(binding)) return null;
    const result = await binding.subscribe(ask);
    return result.kind;
  };
}
