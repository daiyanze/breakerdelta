import { WorkerEntrypoint } from "cloudflare:workers";

export class SiteCacheEntrypoint extends WorkerEntrypoint {
  purge() {
    return { purged: 0 };
  }
}

export default {
  fetch() {
    return new Response("bd-web is being set up", { status: 503 });
  },
};
