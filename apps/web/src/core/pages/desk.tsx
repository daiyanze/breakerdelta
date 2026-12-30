/** @jsxImportSource dicranum */
import { type Language, LanguageSchema } from "@bd/contracts";
import type { DeskSignInMethod, DeskTopic } from "@bd/ports";
import {
  DeskBar,
  type DeskBarProps,
  DeskPart,
  DeskShell,
  DeskSignIn,
  type DeskSignInProps,
  type DeskSignInText,
  DeskTools,
} from "@bd/ui/patterns";
import { ThemeSwitch } from "@bd/ui/primitives";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import { Button, RadioGroup, signal } from "dicranum";
import type { Child, JSX } from "dicranum/jsx-runtime";
import {
  LANGUAGE_NAMES,
  STRINGS,
  type StringKey,
  type Translate,
  translator,
} from "../strings/index.ts";
import { isMailPage, type MailPanel, mailTab } from "./desk-mail.tsx";
import {
  checksTab,
  correctionsTab,
  type DeskData,
  deleteTab,
  isSettingsPage,
  modelsTab,
  scansTab,
  settingsTab,
  type TabState,
  topicsTab,
} from "./desk-tabs.tsx";
import { siteHead } from "./head.tsx";
import { chainWarnings } from "./setup-summaries.tsx";

export const DESK_PATH = "/admin";
export const DESK_SIGN_IN_PATH = "/admin/sign-in";
export const DESK_SIGN_OUT_PATH = "/admin/sign-out";
export const DESK_LANGUAGE_PATH = "/admin/language";

const WORDMARK = "Breaker Delta";

const LANGUAGES: readonly Language[] = LanguageSchema.options;

const METHODS = [
  { method: "local", name: "desk.ac1", help: "desk.ac1H" },
  { method: "password", name: "desk.ac2", help: "desk.ac2H" },
  { method: "access", name: "desk.ac3", help: "desk.ac3H" },
  { method: "proxy", name: "desk.ac4", help: "desk.ac4H" },
] as const satisfies readonly { method: DeskSignInMethod; name: StringKey; help: StringKey }[];

export interface DeskView {
  account: string;
  method: DeskSignInMethod;
  canSignOut: boolean;
  tab: DeskPageId;
  data?: DeskData | null;
  state?: TabState;
  into?: DeskTopic | null;
  now?: number;
  mail?: MailPanel | null;
}

function deskTheme(lang: Language): JSX.Element {
  const t = translator(lang);
  return <ThemeSwitch toDark={t("theme.toDark")} toLight={t("theme.toLight")} />;
}

function deskTools(
  lang: Language,
  view: Pick<DeskView, "canSignOut">,
): Pick<DeskBarProps, "language" | "theme" | "signOut"> {
  const t = translator(lang);
  return {
    language: {
      label: t("desk.langLabel"),
      action: DESK_LANGUAGE_PATH,
      field: "lang",
      options: LANGUAGES.map((l) => ({
        lang: l,
        name: LANGUAGE_NAMES[l],
        current: l === lang,
      })),
    },
    theme: deskTheme(lang),
    ...(view.canSignOut ? { signOut: { action: DESK_SIGN_OUT_PATH, label: t("desk.out") } } : {}),
  };
}

export function deskBar(
  lang: Language,
  view: Pick<DeskView, "account" | "canSignOut">,
): JSX.Element {
  const t = translator(lang);
  return (
    <DeskBar
      name={WORDMARK}
      sub={t("desk.sub")}
      signedIn={t("desk.signed", { account: view.account })}
      {...deskTools(lang, view)}
      back={{ href: "/", label: t("desk.back") }}
    />
  );
}

export const DESK_PAGES = [
  "scans",
  "topics",
  "checks",
  "delete",
  "corrections",
  "mail",
  "delivery",
  "sends",
  "subscribers",
  "people",
  "scanning",
  "sources",
  "models",
  "counters",
  "queue",
  "retention",
  "access",
] as const;
export type DeskPageId = (typeof DESK_PAGES)[number];

export const isDeskPage = (s: string): s is DeskPageId =>
  (DESK_PAGES as readonly string[]).includes(s);

interface PageText {
  label: StringKey;
  title: StringKey;
  note?: StringKey;
}

const TEXTS: Record<DeskPageId, PageText> = {
  scans: { label: "desk.t5", title: "desk.rnT", note: "desktab.rnN" },
  topics: { label: "desk.t3", title: "desk.tpT", note: "desk.tpN" },
  checks: { label: "desk.nav.checks", title: "desktab.ckT" },
  delete: { label: "desk.nav.delete", title: "desk.dlT", note: "desk.dlI" },
  corrections: { label: "desk.t4", title: "desk.fxT", note: "desk.fxN" },
  mail: { label: "mail.nx", title: "mail.nx", note: "mail.nxd" },
  delivery: { label: "mail.dl", title: "mail.dl", note: "mail.dld" },
  sends: { label: "mail.rs", title: "mail.rs", note: "mail.rsd" },
  subscribers: { label: "mail.sb", title: "mail.sb", note: "mail.sbd" },
  people: { label: "mail.ad", title: "mail.ad", note: "mail.add" },
  scanning: { label: "desk.nav.scanning", title: "desk.nav.scanning", note: "desk.setN" },
  sources: { label: "desktab.groupsT", title: "desktab.groupsT", note: "desktab.groupsN" },
  models: { label: "desk.nav.models", title: "desk.pvT" },
  counters: { label: "counters.title", title: "counters.title", note: "counters.note" },
  queue: { label: "desk.nav.queue", title: "desk.mqT", note: "desk.setN" },
  retention: { label: "desk.keT", title: "desk.keT", note: "desk.setN" },
  access: { label: "desk.nav.access", title: "desk.acL", note: "desk.acH" },
};

const GROUPS: readonly { title: StringKey; pages: readonly DeskPageId[] }[] = [
  { title: "desk.nav.content", pages: ["topics", "checks", "delete", "corrections"] },
  { title: "mail.t6", pages: ["mail", "delivery", "sends", "subscribers", "people"] },
  {
    title: "desk.t1",
    pages: ["scanning", "sources", "models", "counters", "queue", "retention", "access"],
  },
];

export const deskHref = (page: DeskPageId): string => `${DESK_PATH}/${page}`;

export interface DeskFrame {
  title: string;
  path: string;
  note?: string;
  waiting?: Partial<Record<DeskPageId, number>>;
}

export function deskFrame(
  lang: Language,
  view: Pick<DeskView, "account" | "canSignOut">,
  frame: DeskFrame,
  content: Child,
): JSX.Element {
  const t = translator(lang);
  const said = t as unknown as (key: StringKey) => string;
  const link = (page: DeskPageId) => {
    const waits = frame.waiting?.[page] ?? 0;
    return {
      href: deskHref(page),
      label: said(TEXTS[page].label),
      ...(waits > 0 ? { badge: String(waits) } : {}),
    };
  };
  return (
    <Document
      lang={lang}
      skip={t("skip.main")}
      title={`${frame.title} · ${t("desk.name")}`}
      head={siteHead()}
    >
      <DeskShell
        name={WORDMARK}
        sub={t("desk.sub")}
        menu={t("desk.nav.menu")}
        path={frame.path}
        links={[
          link("scans"),
          ...GROUPS.map((group) => ({
            title: said(group.title),
            links: [
              ...group.pages.map(link),
              ...(group.title === "desk.t1"
                ? [{ href: `${DESK_PATH}/settings`, label: t("desk.nav.all") }]
                : []),
            ],
          })),
        ]}
        tools={<DeskTools {...deskTools(lang, view)} />}
        foot={
          <div class="DeskShell-foot">
            <span>{t("desk.signed", { account: view.account })}</span>
            <Button href="/" size="small" kind="quiet">
              {t("desk.back")}
            </Button>
          </div>
        }
        title={frame.title}
        {...(frame.note === undefined ? {} : { note: frame.note })}
      >
        {content}
      </DeskShell>
    </Document>
  );
}

export function deskWaiting(t: Translate, data: DeskData): Partial<Record<DeskPageId, number>> {
  const echoes = (data.checks?.topics ?? []).flatMap((topic) => topic.echoes);
  return {
    scans: data.scans.filter((scan) => scan.retryable).length,
    checks: echoes.filter((echo) => echo.state === "recorded").length,
    models: data.setup === undefined ? 0 : chainWarnings(t, data.setup).length,
  };
}

function content(lang: Language, page: DeskPageId, view: DeskView): JSX.Element | null {
  const t = translator(lang);
  if (page === "access") {
    return (
      <DeskPart id="desk-sign-in-part">
        <RadioGroup
          id="desk-sign-in"
          label={t("desk.acL")}
          hideLabel
          value={signal<string>(view.method)}
          options={METHODS.map((m) => ({ value: m.method, label: t(m.name), hint: t(m.help) }))}
        />
      </DeskPart>
    );
  }
  if (isMailPage(page)) return view.mail ? mailTab(t, lang, view.mail, page) : null;
  const data = view.data ?? null;
  if (data === null) return null;
  const state = view.state ?? {};
  if (isSettingsPage(page)) return settingsTab(t, lang, data, state, page);
  switch (page) {
    case "scans":
      return scansTab(t, lang, data, state);
    case "topics":
      return topicsTab(t, lang, data, state, view.into ?? null);
    case "checks":
      return checksTab(t, lang, data, state);
    case "delete":
      return deleteTab(t, data, state);
    case "corrections":
      return correctionsTab(t, lang, data, state, view.now ?? 0);
    case "models":
      return modelsTab(t, data, state);
    default:
      return null;
  }
}

export function deskPage(lang: Language, view: DeskView): JSX.Element {
  const t = translator(lang);
  const said = t as unknown as (key: StringKey) => string;
  const { title, note } = TEXTS[view.tab];
  return deskFrame(
    lang,
    view,
    {
      title: said(title),
      path: deskHref(view.tab),
      ...(note === undefined ? {} : { note: said(note) }),
      ...(view.data ? { waiting: deskWaiting(t, view.data) } : {}),
    },
    content(lang, view.tab, view),
  );
}

export type SignInView =
  | { kind: "password"; triesLeft: number | null }
  | { kind: "paused"; until: number; timeZone: string }
  | { kind: "in"; method: Exclude<DeskSignInMethod, "password">; account: string };

export type Refusal =
  | { kind: "not-this-machine" }
  | { kind: "unlisted"; account: string }
  | { kind: "closed" };

export function clockIn(at: number, timeZone: string): string {
  const format = (zone: string) =>
    new Intl.DateTimeFormat("en-GB", {
      timeZone: zone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(at));
  try {
    return format(timeZone);
  } catch {
    return format("UTC");
  }
}

function naming(
  lang: Language,
  key: "signin.cf" | "signin.px" | "signin.nl",
  account: string,
): DeskSignInText {
  const [before = "", after = ""] = STRINGS[lang][key].split("{account}");
  return [before, account, after];
}

function signInDocument(lang: Language, content: DeskSignInProps): JSX.Element {
  const t = translator(lang);
  return (
    <Document lang={lang} skip={t("skip.main")} title={t("desk.name")} head={siteHead()}>
      <DeskBar
        name={t("signin.bar")}
        plain
        language={{
          label: t("signin.lang"),
          action: DESK_LANGUAGE_PATH,
          field: "lang",
          options: LANGUAGES.map((l) => ({
            lang: l,
            name: LANGUAGE_NAMES[l],
            current: l === lang,
          })),
        }}
        theme={deskTheme(lang)}
      />
      <main class="page" id={MAIN_ID} tabindex={-1}>
        <DeskSignIn {...content} />
      </main>
    </Document>
  );
}

export function deskSignInPage(lang: Language, view: SignInView): JSX.Element {
  const t = translator(lang);
  const password = {
    action: DESK_SIGN_IN_PATH,
    field: "password",
    label: t("signin.pw"),
    button: t("signin.open"),
  };
  const title = t("signin.open");
  switch (view.kind) {
    case "password":
      return signInDocument(lang, {
        title,
        intro: t("signin.intro"),
        password: { ...password, invalid: view.triesLeft !== null },
        ...(view.triesLeft === null ? {} : { alert: t("signin.wrong", { left: view.triesLeft }) }),
        note: t("signin.forgot"),
      });
    case "paused":
      return signInDocument(lang, {
        title,
        password: { ...password, paused: true },
        alert: t("signin.many", { time: clockIn(view.until, view.timeZone) }),
        note: t("signin.forgot"),
      });
    case "in":
      return signInDocument(lang, {
        title,
        message:
          view.method === "local"
            ? t("signin.local")
            : naming(lang, view.method === "access" ? "signin.cf" : "signin.px", view.account),
        go: { href: DESK_PATH, text: t("signin.go") },
      });
  }
}

export function deskRefusedPage(lang: Language, refusal: Refusal): JSX.Element {
  const t = translator(lang);
  const title = t("signin.open");
  switch (refusal.kind) {
    case "not-this-machine":
      return signInDocument(lang, { title, message: t("signin.localx") });
    case "unlisted":
      return signInDocument(lang, {
        title,
        alert: naming(lang, "signin.nl", refusal.account),
        note: t("signin.ask"),
      });
    case "closed":
      return signInDocument(lang, { title, message: t("desk.closed") });
  }
}
