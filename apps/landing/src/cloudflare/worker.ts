import { BEATS } from "../core/beats.ts";
import { createLanding, type Landing } from "../core/landing.ts";
import { cloudflareBoards, type SiteBindings } from "./boards.ts";
import { cloudflareSubscribe } from "./subscribe.ts";

export type Env = SiteBindings;

let landing: Landing | undefined;

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    landing ??= createLanding({
      beats: BEATS,
      boards: cloudflareBoards(env, () => caches.open("landing-boards")),
      subscribe: cloudflareSubscribe(env),
    });
    return landing.fetch(request, (work) => ctx.waitUntil(work));
  },
} satisfies ExportedHandler<Env>;
