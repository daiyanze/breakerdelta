import type { Language } from "@bd/contracts";
import type { DeskActions, DeskEditor, DeskSignInMethod } from "@bd/ports";
import { DESK_PATH } from "../pages/desk.tsx";
import {
  SETTINGS_TAB,
  SETUP_NAME_PATH,
  SETUP_SCAN_PATH,
  SETUP_SOURCES_PATH,
  SETUP_SUMMARIES_PATH,
  type SetupView,
} from "../pages/desk-setup.tsx";

export interface SetupRequest {
  lang: Language;
  editor: DeskEditor;
  actions: DeskActions;
  shell: { account: string; canSignOut: boolean; method: DeskSignInMethod };
  draw: (view: SetupView, status: number) => Response;
  seeOther: (location: string) => Response;
}

export async function showSetup(request: SetupRequest, url: URL): Promise<Response | null> {
  const setup = await request.actions.setup();
  if (setup.finished) return null;
  const ms = Number(url.searchParams.get("ms"));
  const view: SetupView = { ...request.shell, setup };
  if (url.searchParams.get("done") === "key" && Number.isFinite(ms) && ms >= 0) {
    view.summaries = { ok: true, ms };
  }
  return request.draw(view, 200);
}

const text = (form: FormData, name: string) => {
  const v = form.get(name);
  return typeof v === "string" ? v : "";
};

async function postName(request: SetupRequest, form: FormData): Promise<Response> {
  const typed = text(form, "name");
  const result = await request.actions.setupName(request.editor, typed);
  if (result.kind === "ok") return request.seeOther(DESK_PATH);
  const setup = await request.actions.setup();
  return request.draw({ ...request.shell, setup, name: { reason: result.reason, typed } }, 422);
}

async function postSummaries(request: SetupRequest, form: FormData): Promise<Response> {
  const back = text(form, "back") === "settings" ? "settings" : "setup";
  const preset = form.get("skip") !== null ? "none" : text(form, "preset");
  const key = text(form, "key");
  const result = await request.actions.setupSummaries(request.editor, {
    preset,
    ...(key === "" ? {} : { key }),
  });
  if (result.kind === "ok" || result.kind === "skipped") {
    const ms = result.kind === "ok" ? `&ms=${result.ms}` : "";
    return request.seeOther(
      back === "settings"
        ? `${SETTINGS_TAB}&done=provider`
        : `${DESK_PATH}?done=${result.kind === "ok" ? "key" : "skip"}${ms}`,
    );
  }
  const setup = await request.actions.setup();
  const reason = result.kind === "unknown" ? "unknown" : result.reason;
  if (back === "settings") return request.seeOther(`${SETTINGS_TAB}&failed=${reason}`);
  return request.draw(
    { ...request.shell, setup, summaries: { ok: false, reason, preset } },
    result.kind === "unknown" ? 404 : 422,
  );
}

async function postSources(request: SetupRequest, form: FormData): Promise<Response> {
  const enabled = form.getAll("group").filter((v): v is string => typeof v === "string");
  await request.actions.setupSources(request.editor, enabled);
  return request.seeOther(DESK_PATH);
}

async function postScan(request: SetupRequest): Promise<Response> {
  await request.actions.startScan(request.editor);
  return request.seeOther(DESK_PATH);
}

export const SETUP_HANDLERS: Record<
  string,
  (request: SetupRequest, form: FormData) => Promise<Response>
> = {
  [SETUP_NAME_PATH]: postName,
  [SETUP_SUMMARIES_PATH]: postSummaries,
  [SETUP_SOURCES_PATH]: postSources,
  [SETUP_SCAN_PATH]: (request) => postScan(request),
};
