import type { Blobs, Database, SiteCache } from "@bd/ports";
import type { Adapter } from "../sources/adapter.ts";
import type { ListedGroup } from "../sources/launch-groups.ts";
import { assignStep } from "./assign.ts";
import { attendStep } from "./attend.ts";
import { belongStep } from "./belong.ts";
import { categorizeStep } from "./categorize.ts";
import { changesStep } from "./changes.ts";
import { commitStep } from "./commit.ts";
import { computeStep } from "./compute.ts";
import { enrichStep } from "./enrich.ts";
import { guideStep } from "./guide.ts";
import { ingestStep } from "./ingest.ts";
import { launchNotesStep } from "./launch-notes.ts";
import { type MailDeps, mailStep } from "./mail/step.ts";
import type { RunModel } from "./model.ts";
import { boardPublishStep, publishStep } from "./publish.ts";
import { retentionStep } from "./retention.ts";
import type { Step } from "./runner.ts";
import { scanStep } from "./scan.ts";
import { selectStep } from "./select.ts";
import { sourcesStep } from "./sources.ts";
import { forgetStep } from "./subscribe/forget.ts";
import { summarizeStep } from "./summarize.ts";
import { traditionalStep } from "./traditional.ts";
import { validateStep } from "./validate.ts";

export const STEP_NAMES = [
  "sources",
  "scan",
  "ingest",
  "assign",
  "belong",
  "attend",
  "compute",
  "publish-board",
  "changes",
  "select",
  "enrich",
  "summarize",
  "validate",
  "commit",
  "guide",
  "categorize",
  "launch-notes",
  "publish",
  "mail",
  "forget",
  "retention",
  "traditional",
] as const;

export interface StepDeps {
  blobs: Blobs;
  fetch: typeof fetch;
  model: RunModel;
  site: SiteCache;
  groups: readonly ListedGroup[];
  adapters: Readonly<Record<string, Adapter>>;
  mail: MailDeps | null;
  contentDb?: Database | null;
  privateDb?: Database | null;
  replayedSources?: boolean;
}

export function buildSteps(deps: StepDeps): Step[] {
  const { blobs, adapters } = deps;
  return [
    sourcesStep({ groups: deps.groups }),
    scanStep({ blobs, fetch: deps.fetch, groups: deps.groups, adapters }),
    ingestStep({ blobs, adapters }),
    assignStep({
      driver: deps.model.assign,
      queue: deps.model.assignQueue ?? null,
      blobs,
      ...(deps.replayedSources ? { ignoreSourceDates: true } : {}),
    }),
    belongStep({
      driver: deps.model.belong ?? null,
      ...(deps.replayedSources ? { ignoreSourceDates: true } : {}),
    }),
    attendStep({
      driver: deps.model.attend ?? null,
      ...(deps.replayedSources ? { ignoreSourceDates: true } : {}),
    }),
    computeStep(deps.replayedSources ? { ignoreSourceDates: true } : {}),
    boardPublishStep({ site: deps.site }),
    changesStep(),
    selectStep(),
    enrichStep({
      blobs,
      fetch: deps.fetch,
      skip: deps.model.summarize === null && !deps.model.summarizeQueue,
    }),
    summarizeStep({
      driver: deps.model.summarize,
      blobs,
      queue: deps.model.summarizeQueue ?? null,
    }),
    validateStep({ blobs }),
    commitStep({ blobs, groups: deps.groups }),
    guideStep({ driver: deps.model.guide ?? null, db: deps.contentDb ?? null }),
    categorizeStep({ driver: deps.model.categorize ?? null }),
    launchNotesStep({ driver: deps.model.launch ?? null, db: deps.contentDb ?? null }),
    publishStep({ site: deps.site }),
    mailStep(deps.mail),
    forgetStep(deps.privateDb ?? null),
    retentionStep({ blobs }),
    traditionalStep(),
  ];
}
