/** @jsxImportSource dicranum */

import type { Language } from "@bd/contracts";
import type { DeskSettingIssue, DeskSettingsView } from "@bd/ports";
import { DeskPart, DeskRow, type DeskRowControl } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import { Alert, Button, Item, List, PageHead } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { type Translate, translator } from "../strings/index.ts";
import { hidden, lines, NoticeLine } from "./desk-form.tsx";
import { siteHead } from "./head.tsx";

export const DESK_SETTINGS_PATH = "/admin/settings";

export type SettingsNotice = "saved" | "unchanged" | "invalid" | "conflict" | null;

export interface SettingsPageProps {
  view: DeskSettingsView;
  notice: SettingsNotice;
  submitted?: Record<string, string>;
  issues?: DeskSettingIssue[];
}

type Kind = "number" | "text" | "boolean" | "json";

function kindOf(value: unknown): Kind {
  if (typeof value === "number") return "number";
  if (typeof value === "string") return "text";
  if (typeof value === "boolean") return "boolean";
  return "json";
}

function shown(value: unknown): string {
  if (value === undefined) return "-";
  const kind = kindOf(value);
  if (kind === "json") return JSON.stringify(value);
  return String(value);
}

export const SETTINGS_VERSION_FIELD = "settings-version";

export const NOT_JSON = "invalid_json";

export function readSettingsForm(
  form: FormData,
  current: Record<string, unknown>,
): { patch: Record<string, unknown>; submitted: Record<string, string>; notJson: string[] } {
  const patch: Record<string, unknown> = {};
  const submitted: Record<string, string> = {};
  const notJson: string[] = [];
  for (const [key, value] of Object.entries(current)) {
    const raw = form.get(key);
    if (typeof raw !== "string") continue;
    submitted[key] = raw;
    const kind = kindOf(value);
    const text = raw.trim();
    if (kind === "number") {
      const n = text === "" ? Number.NaN : Number(text);
      patch[key] = Number.isFinite(n) ? n : raw;
    } else if (kind === "boolean") {
      patch[key] = raw === "true" ? true : raw === "false" ? false : raw;
    } else if (kind === "json") {
      try {
        patch[key] = JSON.parse(text);
      } catch {
        patch[key] = raw;
        notJson.push(key);
      }
    } else {
      patch[key] = raw;
    }
  }
  return { patch, submitted, notJson };
}

function issueText(t: Translate, issue: DeskSettingIssue): string {
  switch (issue.code) {
    case "too_small":
      return issue.limit === undefined
        ? t("desk.settings.bad")
        : t("desk.settings.small", { limit: issue.limit });
    case "too_big":
      return issue.limit === undefined
        ? t("desk.settings.bad")
        : t("desk.settings.big", { limit: issue.limit });
    case "invalid_type":
      return t("desk.settings.type");
    case NOT_JSON:
      return t("desk.settings.json");
    case "unknown_key":
      return t("desk.settings.unknown");
    default:
      return t("desk.settings.bad");
  }
}

function when(iso: string): string {
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

function control(key: string, value: unknown, text: string, invalid: boolean): DeskRowControl {
  const kind = kindOf(value);
  const own = { name: key, value: text, invalid };
  if (kind === "boolean") {
    return {
      ...own,
      kind: "select",
      value: text === "true" ? "true" : "false",
      options: ["true", "false"].map((v) => ({ value: v, label: v })),
    };
  }
  if (kind === "number") return { ...own, kind, step: "any" };
  return { ...own, kind: kind === "json" ? "lines" : "text" };
}

const NOTICES = {
  saved: "desk.settings.saved",
  unchanged: "desk.settings.unchanged",
  invalid: "desk.settings.invalid",
  conflict: "desk.settings.conflict",
} as const;

export function deskSettingsPage(lang: Language, props: SettingsPageProps): JSX.Element {
  const t = translator(lang);
  const { view, notice } = props;
  const issues = new Map<string, DeskSettingIssue[]>();
  for (const issue of props.issues ?? []) {
    const key = issue.key.split(".")[0] ?? "";
    issues.set(key, [...(issues.get(key) ?? []), issue]);
  }
  const whole = issues.get("") ?? [];
  return (
    <Document
      lang={lang}
      skip={t("skip.main")}
      title={`${t("desk.settings")} · ${t("desk.name")}`}
      head={siteHead()}
    >
      <main class="page" id={MAIN_ID} tabindex={-1}>
        <div class="DeskTabs DeskTabs-wide">
          <PageHead
            title={t("desk.settings")}
            tabTitle={false}
            back={{ href: "/admin", label: t("desk.name") }}
          >
            {t("desk.settings.intro")}
          </PageHead>
          <NoticeLine
            notice={
              notice === null
                ? undefined
                : {
                    text: t(NOTICES[notice]),
                    alert: notice !== "saved" && notice !== "unchanged",
                  }
            }
          />
          {whole.map((issue) => (
            <Alert tone="bad">{issueText(t, issue)}</Alert>
          ))}
          <DeskPart
            id="settings"
            note={lines([
              view.updatedAt === null
                ? t("desk.settings.defaults")
                : t("desk.settings.updated", { time: when(view.updatedAt) }),
              t("desk.settings.list"),
            ])}
          >
            <form class="stack" method="post" action={DESK_SETTINGS_PATH}>
              {hidden({ [SETTINGS_VERSION_FIELD]: view.version })}
              <List>
                {Object.entries(view.current).map(([key, value]) => {
                  const own = issues.get(key) ?? [];
                  const text = props.submitted?.[key] ?? shown(value);
                  return (
                    <DeskRow
                      id={`set-${key}`}
                      label={key}
                      {...(own.length === 0
                        ? {}
                        : { help: own.map((issue) => issueText(t, issue)).join(" ") })}
                      controls={[control(key, value, text, own.length > 0)]}
                    />
                  );
                })}
              </List>
              <div class="form-foot">
                <Button type="submit" kind="main">
                  {t("desk.settings.save")}
                </Button>
              </div>
            </form>
          </DeskPart>
          <DeskPart
            id="settings-history"
            title={t("desk.settings.history")}
            {...(view.history.length === 0 ? { note: t("desk.settings.none") } : {})}
          >
            {view.history.length === 0 ? null : (
              <List>
                {view.history.map((entry) => (
                  <Item
                    title={<time datetime={entry.changedAt}>{when(entry.changedAt)}</time>}
                    note={lines(
                      entry.changes.map((change) => (
                        <>
                          <code>{change.key}</code>: {shown(change.from)} → {shown(change.to)}
                        </>
                      )),
                    )}
                  />
                ))}
              </List>
            )}
          </DeskPart>
        </div>
      </main>
    </Document>
  );
}
