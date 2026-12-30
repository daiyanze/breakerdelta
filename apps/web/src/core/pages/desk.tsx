/** @jsxImportSource dicranum */
import { type Language, LanguageSchema } from "@bd/contracts";
import type { DeskSignInMethod, DeskTopic } from "@bd/ports";
import {
  DeskBar,
  DeskPart,
  DeskSignIn,
  type DeskSignInProps,
  type DeskSignInText,
  type DeskTab,
  DeskTabs,
} from "@bd/ui/patterns";
import { ThemeSwitch } from "@bd/ui/primitives";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import { RadioGroup, signal } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { LANGUAGE_NAMES, STRINGS, type StringKey, translator } from "../strings/index.ts";
import { type MailPanel, mailTab } from "./desk-mail.tsx";
import {
  correctionsTab,
  type DeskData,
  scansTab,
  settingsTab,
  type TabState,
  topicsTab,
} from "./desk-tabs.tsx";
import { siteHead } from "./head.tsx";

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
  tab: string | null;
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
      language={{
        label: t("desk.langLabel"),
        action: DESK_LANGUAGE_PATH,
        field: "lang",
        options: LANGUAGES.map((l) => ({
          lang: l,
          name: LANGUAGE_NAMES[l],
          current: l === lang,
        })),
      }}
      theme={deskTheme(lang)}
      {...(view.canSignOut
        ? { signOut: { action: DESK_SIGN_OUT_PATH, label: t("desk.out") } }
        : {})}
      back={{ href: "/", label: t("desk.back") }}
    />
  );
}

export function deskPage(lang: Language, view: DeskView): JSX.Element {
  const t = translator(lang);
  const tab = (
    id: string,
    label: string,
    title: string,
    note?: string,
    content?: JSX.Element,
    wide?: boolean,
  ) =>
    ({
      id,
      label,
      href: `${DESK_PATH}?tab=${id}`,
      title,
      ...(note === undefined ? {} : { note }),
      ...(content === undefined ? {} : { content }),
      ...(wide === true ? { wide } : {}),
    }) satisfies DeskTab;
  const signIn = (
    <DeskPart id="desk-sign-in-part" title={t("desk.acL")} note={t("desk.acH")}>
      <RadioGroup
        id="desk-sign-in"
        label={t("desk.acL")}
        hideLabel
        value={signal<string>(view.method)}
        options={METHODS.map((m) => ({ value: m.method, label: t(m.name), hint: t(m.help) }))}
      />
    </DeskPart>
  );
  const data = view.data ?? null;
  const selected = view.tab ?? "settings";
  const state = (id: string): TabState => (id === selected ? (view.state ?? {}) : {});
  return (
    <Document lang={lang} skip={t("skip.main")} title={t("desk.name")} head={siteHead()}>
      {deskBar(lang, view)}
      <main class="page" id={MAIN_ID} tabindex={-1}>
        <DeskTabs
          label={t("desk.sub")}
          selected={selected}
          tabs={[
            tab(
              "settings",
              t("desk.t1"),
              t("desk.setT"),
              t("desk.setN"),
              data === null ? signIn : settingsTab(t, lang, data, state("settings"), signIn),
            ),
            tab(
              "topics",
              t("desk.t3"),
              t("desk.tpT"),
              t("desk.tpN"),
              data === null
                ? undefined
                : topicsTab(t, lang, data, state("topics"), view.into ?? null),
            ),
            tab(
              "corrections",
              t("desk.t4"),
              t("desk.fxT"),
              t("desk.fxN"),
              data === null
                ? undefined
                : correctionsTab(t, lang, data, state("corrections"), view.now ?? 0),
            ),
            tab(
              "scans",
              t("desk.t5"),
              t("desk.rnT"),
              undefined,
              data === null ? undefined : scansTab(t, lang, data, state("scans")),
              true,
            ),
            tab(
              "mail",
              t("mail.t6"),
              t("mail.t6"),
              undefined,
              view.mail ? mailTab(t, lang, view.mail) : undefined,
              true,
            ),
          ]}
        />
      </main>
    </Document>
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
