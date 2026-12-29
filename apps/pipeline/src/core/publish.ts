import type { SiteCache } from "@bd/ports";
import type { CommitOutput } from "./commit.ts";
import type { ComputeOutput } from "./compute.ts";
import type { Step } from "./runner.ts";
import { outputOf } from "./summarize.ts";

export interface PublishDeps {
  site: SiteCache;
}

export interface PublishOutput {
  failed?: true;
  topics: number;
  purged: number;
}

export function boardPublishStep(deps: PublishDeps): Step {
  return {
    name: "publish-board",
    async run(ctx): Promise<PublishOutput> {
      const { formed, wentFlat } = outputOf<ComputeOutput>(ctx, "compute");
      const topicIds = [...new Set([...formed, ...wentFlat])];
      try {
        const { purged } = await deps.site.purge({ slot: ctx.slot, topicIds });
        return { topics: topicIds.length, purged };
      } catch {
        return { topics: topicIds.length, purged: 0, failed: true };
      }
    },
  };
}

export function publishStep(deps: PublishDeps): Step {
  return {
    name: "publish",
    async run(ctx): Promise<PublishOutput> {
      const { published, discarded } = outputOf<CommitOutput>(ctx, "commit");
      const topicIds = [...new Set([...published, ...discarded])];
      const { purged } = await deps.site.purge({ slot: ctx.slot, topicIds });
      return { topics: topicIds.length, purged };
    },
  };
}
