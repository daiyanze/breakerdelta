import type { Language } from "@bd/contracts";
import type { DeskActions, DeskEditor, DeskMail } from "@bd/ports";
import { renderDocument } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import {
  DESK_LANGUAGE_PATH,
  DESK_PATH,
  DESK_SIGN_IN_PATH,
  DESK_SIGN_OUT_PATH,
  deskHref,
  deskPage,
  deskRefusedPage,
  deskSignInPage,
  isDeskPage,
} from "../pages/desk.tsx";
import {
  DESK_SETTINGS_PATH,
  deskSettingsPage,
  NOT_JSON,
  readSettingsForm,
  SETTINGS_VERSION_FIELD,
  type SettingsNotice,
} from "../pages/desk-settings.tsx";
import { deskSetupPage } from "../pages/desk-setup.tsx";
import { type DeskConfig, type DeskVars, deskConfig } from "./config.ts";
import { type Admission, admit, PASSWORD_EDITOR } from "./gate.ts";
import { deskLanguage, deskLanguageOf, languageCookie } from "./language.ts";
import { MAIL_HANDLERS, MAIL_READS } from "./mail.ts";
import { issueSession, sessionCookie } from "./session.ts";
import { SETUP_HANDLERS, type SetupRequest, showSetup } from "./setup.ts";
import { showDesk, TAB_HANDLERS, type TabRequest } from "./tabs.ts";

export interface DeskOptions {
  vars: DeskVars;
  actions: DeskActions | null;
  mail?: DeskMail | null;
  fetch?: typeof fetch;
  now?: () => number;
}

export interface Connection {
  address: string | null;
}

export function isDeskPath(pathname: string): boolean {
  return pathname === DESK_PATH || pathname.startsWith(`${DESK_PATH}/`);
}

const PRIVATE = { "cache-control": "no-store", "x-frame-options": "DENY" } as const;

function page(
  document: JSX.Element,
  status: number,
  headers: Record<string, string> = {},
): Response {
  return new Response(renderDocument(document), {
    status,
    headers: { "content-type": "text/html; charset=utf-8", ...PRIVATE, ...headers },
  });
}

function seeOther(location: string, headers: Record<string, string> = {}): Response {
  return new Response(null, { status: 303, headers: { location, ...PRIVATE, ...headers } });
}

function refused(lang: Language, admission: Exclude<Admission, { kind: "in" }>): Response {
  if (admission.kind === "sign-in") return seeOther(DESK_SIGN_IN_PATH);
  return page(deskRefusedPage(lang, admission), 403);
}

async function matches(typed: string, password: string): Promise<boolean> {
  const digest = async (s: string) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [a, b] = await Promise.all([digest(typed), digest(password)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

async function signInForm(
  lang: Language,
  options: DeskOptions,
  now: number,
  timeZone: () => Promise<string>,
): Promise<Response> {
  const until = await (options.actions?.pausedUntil() ?? Promise.resolve(null)).catch(() => null);
  if (until !== null && until > now) {
    return page(deskSignInPage(lang, { kind: "paused", until, timeZone: await timeZone() }), 200);
  }
  return page(deskSignInPage(lang, { kind: "password", triesLeft: null }), 200);
}

async function signIn(
  request: Request,
  url: URL,
  lang: Language,
  config: Extract<DeskConfig, { method: "password" }>,
  options: DeskOptions,
  now: number,
  timeZone: () => Promise<string>,
): Promise<Response> {
  if (options.actions === null) return page(deskRefusedPage(lang, { kind: "closed" }), 503);
  const form = await request.formData().catch(() => null);
  const typed = form?.get("password");
  const matched = typeof typed === "string" && (await matches(typed, config.password));
  const result = await options.actions.signIn({
    editor: { id: PASSWORD_EDITOR, method: "password" },
    matched,
  });
  if (result.kind === "ok") {
    const value = await issueSession(config.password, result.sessionUntil);
    const maxAge = Math.max(0, Math.floor((result.sessionUntil - now) / 1000));
    return seeOther(DESK_PATH, { "set-cookie": sessionCookie(value, request, url, maxAge) });
  }
  if (result.kind === "wrong") {
    return page(deskSignInPage(lang, { kind: "password", triesLeft: result.triesLeft }), 401);
  }
  const zone = await timeZone();
  return page(deskSignInPage(lang, { kind: "paused", until: result.until, timeZone: zone }), 429, {
    "retry-after": String(Math.max(1, Math.ceil((result.until - now) / 1000))),
  });
}

async function serveSettings(
  request: Request,
  url: URL,
  lang: Language,
  editor: DeskEditor,
  actions: DeskActions | null,
): Promise<Response> {
  const shell = { account: editor.id, canSignOut: editor.method === "password" };
  if (actions === null) return page(deskRefusedPage(lang, { kind: "closed" }), 503);
  if (request.method === "GET" || request.method === "HEAD") {
    const done = url.searchParams.get("done");
    const notice: SettingsNotice = done === "saved" || done === "unchanged" ? done : null;
    return page(deskSettingsPage(lang, { shell, view: await actions.settings(), notice }), 200);
  }
  if (request.method !== "POST") {
    return new Response("method not allowed", {
      status: 405,
      headers: { allow: "GET, POST", ...PRIVATE },
    });
  }
  const view = await actions.settings();
  const form = await request.formData().catch(() => new FormData());
  const { patch, submitted, notJson } = readSettingsForm(form, view.current);
  const version = form.get(SETTINGS_VERSION_FIELD);
  const result = await actions.changeSettings(
    editor,
    patch,
    typeof version === "string" ? version : "",
  );
  if (result.kind === "saved" || result.kind === "unchanged") {
    return seeOther(`${DESK_SETTINGS_PATH}?done=${result.kind}`);
  }
  if (result.kind === "conflict") {
    const now = await actions.settings();
    return page(deskSettingsPage(lang, { shell, view: now, notice: "conflict" }), 409);
  }
  const issues = result.issues.map((issue) =>
    notJson.includes(issue.key) ? { ...issue, code: NOT_JSON } : issue,
  );
  return page(deskSettingsPage(lang, { shell, view, notice: "invalid", submitted, issues }), 422);
}

export async function serveDesk(
  request: Request,
  options: DeskOptions,
  connection: Connection,
  timeZone: () => Promise<string> = async () => "UTC",
): Promise<Response> {
  const url = new URL(request.url);
  const now = (options.now ?? Date.now)();
  const lang = deskLanguage(request);
  const config = deskConfig(options.vars);
  const reading = request.method === "GET" || request.method === "HEAD";
  if (!reading && request.headers.get("origin") !== url.origin) {
    return page(deskRefusedPage(lang, { kind: "closed" }), 403);
  }
  const admission = await admit({
    request,
    config,
    clientAddress: connection.address,
    now,
    fetch: options.fetch ?? fetch,
  });

  const switching =
    admission.kind === "in" || admission.kind === "sign-in" || admission.kind === "unlisted";
  if (url.pathname === DESK_LANGUAGE_PATH && request.method === "POST" && switching) {
    const form = await request.formData().catch(() => null);
    const picked = deskLanguageOf(form?.get("lang"));
    return seeOther(
      DESK_PATH,
      picked === null ? {} : { "set-cookie": languageCookie(picked, request, url) },
    );
  }

  if (url.pathname === DESK_SIGN_IN_PATH && config.method === "password") {
    if (admission.kind === "in") return seeOther(DESK_PATH);
    if (reading) return signInForm(lang, options, now, timeZone);
    if (request.method === "POST") {
      return signIn(request, url, lang, config, options, now, timeZone);
    }
  }
  if (url.pathname === DESK_SIGN_IN_PATH && admission.kind === "in" && reading) {
    const { editor } = admission;
    if (editor.method !== "password") {
      return page(
        deskSignInPage(lang, { kind: "in", method: editor.method, account: editor.id }),
        200,
      );
    }
  }

  if (admission.kind !== "in") return refused(lang, admission);
  const { editor } = admission;

  if (url.pathname === DESK_SIGN_OUT_PATH && request.method === "POST") {
    await options.actions?.signOut(editor);
    return seeOther(
      "/",
      editor.method === "password" ? { "set-cookie": sessionCookie("", request, url, 0) } : {},
    );
  }
  if (url.pathname === DESK_SETTINGS_PATH) {
    return serveSettings(request, url, lang, editor, options.actions);
  }
  const shell = {
    account: editor.id,
    method: editor.method,
    canSignOut: editor.method === "password",
  };
  const actions = options.actions;
  const tabs: TabRequest | null =
    actions === null
      ? null
      : {
          lang,
          editor,
          actions,
          mail: options.mail ?? null,
          now,
          draw: (view, status) => page(deskPage(lang, { ...shell, ...view }), status),
          seeOther: (location) => seeOther(location),
        };
  const setup: SetupRequest | null =
    actions === null
      ? null
      : {
          lang,
          editor,
          actions,
          shell,
          draw: (view, status) => page(deskSetupPage(lang, view), status),
          seeOther: (location) => seeOther(location),
        };
  const setupHandler = SETUP_HANDLERS[url.pathname];
  if (setupHandler !== undefined) {
    if (request.method !== "POST") {
      return new Response("method not allowed", {
        status: 405,
        headers: { allow: "POST", ...PRIVATE },
      });
    }
    if (setup === null) return page(deskRefusedPage(lang, { kind: "closed" }), 503);
    return setupHandler(setup, await request.formData().catch(() => new FormData()));
  }
  const read = MAIL_READS[url.pathname];
  if (read !== undefined) {
    if (!reading) {
      return new Response("method not allowed", {
        status: 405,
        headers: { allow: "GET", ...PRIVATE },
      });
    }
    if (tabs === null) return page(deskRefusedPage(lang, { kind: "closed" }), 503);
    return read(tabs, url);
  }
  const handler = TAB_HANDLERS[url.pathname] ?? MAIL_HANDLERS[url.pathname];
  if (handler !== undefined) {
    if (request.method !== "POST") {
      return new Response("method not allowed", {
        status: 405,
        headers: { allow: "POST", ...PRIVATE },
      });
    }
    if (tabs === null) return page(deskRefusedPage(lang, { kind: "closed" }), 503);
    return handler(tabs, await request.formData().catch(() => new FormData()));
  }
  const root = url.pathname === DESK_PATH || url.pathname === `${DESK_PATH}/`;
  const named = url.pathname.slice(DESK_PATH.length + 1);
  if (root || isDeskPage(named)) {
    if (!reading)
      return new Response("method not allowed", {
        status: 405,
        headers: { allow: "GET", ...PRIVATE },
      });
    const old = root ? url.searchParams.get("tab") : null;
    if (old !== null) {
      url.searchParams.delete("tab");
      const to = old === "settings" ? "scanning" : isDeskPage(old) ? old : "scans";
      return seeOther(`${deskHref(to)}${url.search}`);
    }
    if (root && setup !== null) {
      const shown = await showSetup(setup, url);
      if (shown !== null) return shown;
    }
    const tab = isDeskPage(named) ? named : actions === null ? "access" : "scans";
    if (tabs !== null) return showDesk(tabs, url, tab);
    return page(deskPage(lang, { ...shell, tab }), 200);
  }
  return new Response("not found", { status: 404, headers: PRIVATE });
}
