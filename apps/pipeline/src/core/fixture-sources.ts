import type { Adapter } from "../sources/adapter.ts";
import { ADAPTERS } from "../sources/adapters/index.ts";
import { LAUNCH_GROUPS, type LaunchGroup } from "../sources/launch-groups.ts";

const REPLAYS = new WeakSet<object>();

export function isReplay(f: typeof fetch | undefined): boolean {
  return f !== undefined && REPLAYS.has(f);
}

export function fixtureFetch(
  read: (file: string) => string | null,
  now: () => number,
  groups: readonly LaunchGroup[] = LAUNCH_GROUPS,
  adapters: Readonly<Record<string, Adapter>> = ADAPTERS,
): typeof fetch {
  const answer = async (input: string | URL | Request): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    for (const group of groups) {
      const adapter = adapters[group.id];
      if (!adapter || adapter.urls(group, now())[0] !== url) continue;
      const body = read(`${group.id}.${adapter.format}`);
      if (body === null) break;
      const type = adapter.format === "json" ? "application/json" : "application/xml";
      return new Response(body, { status: 200, headers: { "content-type": type } });
    }
    return new Response("no fixture", { status: 404 });
  };
  REPLAYS.add(answer);
  return answer as typeof fetch;
}
