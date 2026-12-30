/** @jsxImportSource dicranum */

import { type Language, LanguageSchema } from "@bd/contracts";
import type {
  DeskDeletableList,
  DeskDeleteFilter,
  DeskEchoChecks,
  DeskScan,
  DeskSettingIssue,
  DeskSettingsView,
  DeskSetup,
  DeskSourceGroup,
  DeskSummary,
  DeskTopic,
} from "@bd/ports";
import {
  DeskChecks,
  DeskField,
  DeskFind,
  DeskPart,
  DeskPreview,
  DeskRow,
  type DeskRowControl,
  DeskTable,
  type DeskTableRow,
  SummaryNotice,
} from "@bd/ui/patterns";
import { Notice } from "@bd/ui/primitives";
import { Alert, Badge, Button, Item, List, RadioGroup, signal } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { LANGUAGE_NAMES, STRINGS, type StringKey, type Translate } from "../strings/index.ts";
import { type DeskNotice, hidden, lines, NoticeLine } from "./desk-form.tsx";
import { dicranumWords } from "./dicranum-words.ts";
import { chainWarnings, type SummariesOutcome, summariesForm } from "./setup-summaries.tsx";

export const TAB_PATHS = {
  settings: "/admin/tab/settings",
  topic: "/admin/tab/topic",
  restore: "/admin/tab/restore",
  correction: "/admin/tab/correction",
  delete: "/admin/tab/delete",
  chains: "/admin/tab/chains",
  retry: "/admin/tab/retry",
} as const;

const DESK = "/admin";
const LANGUAGES: readonly Language[] = ["en", "zh", "ja"];
const SITE_LANGUAGES: readonly Language[] = LanguageSchema.options;

export interface DeskData {
  settings: DeskSettingsView;
  groups: DeskSourceGroup[];
  query: string;
  topics: DeskTopic[];
  summaries: DeskSummary[];
  scans: DeskScan[];
  setup?: DeskSetup;
  checks?: DeskEchoChecks;
  deleting?: { filter: DeskDeleteFilter; found: DeskDeletableList };
}

export interface SettingsRefusal {
  submitted: Record<string, string>;
  issues: DeskSettingIssue[];
}

export interface TopicStep {
  topic: string;
  do: "merge" | "split" | "rename" | "move" | "delete" | "image";
  into?: string;
  echoes?: string[];
  name?: string;
}

export interface CorrectionForm {
  summary: string;
  action: "correct" | "withdraw";
  lang: string;
  note: string;
}

export interface TabState {
  notice?: DeskNotice;
  settings?: SettingsRefusal;
  topic?: { step: TopicStep; preview: boolean };
  correction?: { form: CorrectionForm; preview: boolean };
  summaries?: SummariesOutcome;
  deletion?: DeletionPreview;
}

export interface DeletionPreview {
  fields: { name: string; value: string }[];
  found: DeskDeletableList;
  max: number;
  back: string;
}

export function when(at: number): string {
  const iso = new Date(at).toISOString();
  return `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;
}

function pick(texts: { lang: string; text: string }[], lang: Language) {
  return texts.find((x) => x.lang === lang) ?? texts[0];
}

const ROWS = [
  { key: "waveThreshold", label: "desk.thL", unit: "desk.thU", min: 2 },
  { key: "halfLifeHours", label: "desk.hlL", unit: "desk.hlU", help: "desk.hlH", step: "any" },
  { key: "calmAfterDays", label: "desk.cdL", unit: "desk.cdU", min: 1 },
  { key: "risingPercent24h", label: "desk.rsL", unit: "desk.rsU", help: "desk.rsH", step: "any" },
  { key: "rewriteAfterNewEchoes", label: "desk.rwL", fixed: "desk.rwA", unit: "desk.rwU", min: 1 },
  { key: "summariesPerRun", label: "desk.bgL", help: "desk.bgH", min: 0 },
] as const satisfies readonly {
  key: string;
  label: StringKey;
  unit?: StringKey;
  help?: StringKey;
  fixed?: StringKey;
  min?: number;
  step?: "any";
}[];

const KEEP_ROWS = [
  { key: "echoRetentionDays", label: "desk.keL", unit: "desk.rvU", help: "desk.keH", min: 1 },
  { key: "rawRetentionDays", label: "desk.krL", unit: "desk.rvU", help: "desk.krH", min: 1 },
  { key: "runLogRetentionDays", label: "desk.klL", unit: "desk.rvU", help: "desk.klH", min: 1 },
  { key: "unsubscribedDeleteDays", label: "desk.kuL", unit: "desk.rvU", help: "desk.kuH", min: 1 },
] as const satisfies readonly {
  key: string;
  label: StringKey;
  unit: StringKey;
  help: StringKey;
  min: number;
}[];

const MAIL_ROWS = [
  { key: "subscribeLimitPerHour", label: "desk.slL", unit: "desk.slU", help: "desk.slH", min: 1 },
  { key: "subscribeMinFillSeconds", label: "desk.sfL", unit: "desk.sfU", help: "desk.sfH", min: 0 },
  { key: "mailBatchSize", label: "desk.mbL", unit: "desk.mbU", help: "desk.mbH", min: 1 },
  { key: "mailMaxAttempts", label: "desk.maL", unit: "desk.maU", help: "desk.maH", min: 1 },
  { key: "mailSendingLeaseMinutes", label: "desk.mlL", unit: "desk.mlU", help: "desk.mlH", min: 1 },
  { key: "mailBouncesToStop", label: "desk.msL", unit: "desk.msU", help: "desk.msH", min: 1 },
  { key: "mailAddLimit", label: "desk.mhL", unit: "desk.mhU", help: "desk.mhH", min: 1 },
] as const satisfies readonly {
  key: string;
  label: StringKey;
  unit: StringKey;
  help: StringKey;
  min: number;
}[];

const BELONG_MODES = [
  { value: "record", label: "desk.bmRecord" },
  { value: "apply", label: "desk.bmApply" },
  { value: "off", label: "desk.bmOff" },
] as const satisfies readonly { value: string; label: StringKey }[];

export const SETTINGS_PAGES = ["scanning", "sources", "counters", "queue", "retention"] as const;
export type SettingsPage = (typeof SETTINGS_PAGES)[number];

export const PAGE_KEYS: Record<SettingsPage, readonly string[]> = {
  scanning: ["belongMode", "runIntervalMinutes", ...ROWS.map((r) => r.key), "languages"],
  sources: [],
  counters: [],
  queue: MAIL_ROWS.map((r) => r.key),
  retention: KEEP_ROWS.map((r) => r.key),
};

export const isSettingsPage = (s: string): s is SettingsPage =>
  (SETTINGS_PAGES as readonly string[]).includes(s);

export const COUNTERS = [
  {
    name: "Umami",
    on: "umamiEnabled",
    id: "umamiWebsiteId",
    line: "counters.umami.line",
    idLabel: "counters.umami.id",
    cookies: false,
  },
  {
    name: "Plausible",
    on: "plausibleEnabled",
    id: "plausibleDomain",
    line: "counters.plausible.line",
    idLabel: "counters.plausible.id",
    cookies: false,
  },
  {
    name: "Google Analytics",
    on: "googleAnalyticsEnabled",
    id: "googleAnalyticsId",
    line: "counters.ga.line",
    idLabel: "counters.ga.id",
    cookies: true,
  },
] as const satisfies readonly {
  name: string;
  on: string;
  id: string;
  line: StringKey;
  idLabel: StringKey;
  cookies: boolean;
}[];

const INTERVALS = [
  { minutes: 30, label: "desk.iv1" },
  { minutes: 60, label: "desk.iv2" },
  { minutes: 180, label: "desk.iv3" },
] as const;

interface Provider {
  name: string;
  model: string;
  apiKeyRef?: string;
}

function providersOf(current: Record<string, unknown>): Provider[] {
  const list = current.summarizeProviders;
  if (!Array.isArray(list)) return [];
  return list.flatMap((p) => {
    if (p === null || typeof p !== "object") return [];
    const { name, model, apiKeyRef } = p as Record<string, unknown>;
    return [
      {
        name: typeof name === "string" ? name : "",
        model: typeof model === "string" ? model : "",
        ...(typeof apiKeyRef === "string" && apiKeyRef !== "" ? { apiKeyRef } : {}),
      },
    ];
  });
}

export function settingsTab(
  t: Translate,
  lang: Language,
  data: DeskData,
  state: TabState,
  page: SettingsPage,
): JSX.Element {
  const { current, version } = data.settings;
  const refused = state.settings;
  const value = (key: string): string =>
    refused?.submitted[key] ?? (current[key] === undefined ? "" : String(current[key]));
  const issue = (key: string) => refused?.issues.some((i) => i.key === key) === true;
  const help = (key: string, own?: StringKey) =>
    issue(key)
      ? t("desktab.refused")
      : own === undefined
        ? undefined
        : (t as unknown as (k: StringKey) => string)(own);
  const summaries = Number(current.summariesPerRun);
  const pages = Number(current.enrichPagesPerRun);
  const fewPages =
    Number.isFinite(summaries) && Number.isFinite(pages) && summaries > 0 && pages < summaries * 2;
  const interval = value("runIntervalMinutes");
  const intervals: { value: string; label: string }[] = INTERVALS.map((i) => ({
    value: String(i.minutes),
    label: t(i.label),
  }));
  if (interval !== "" && !intervals.some((o) => o.value === interval)) {
    intervals.push({ value: interval, label: t("desktab.everyMinutes", { count: interval }) });
  }
  const languages = Array.isArray(current.languages) ? (current.languages as string[]) : [];
  const languagesNow = refused?.submitted.languages?.split(",") ?? languages;
  const numberRow = (row: (typeof KEEP_ROWS)[number] | (typeof MAIL_ROWS)[number]) => {
    const text = help(row.key, row.help);
    return (
      <DeskRow
        id={`set-${row.key}`}
        label={t(row.label)}
        unit={t(row.unit)}
        {...(text === undefined ? {} : { help: text })}
        controls={[
          {
            kind: "number",
            name: row.key,
            value: value(row.key),
            min: row.min,
            ...(issue(row.key) ? { invalid: true } : {}),
          },
        ]}
      />
    );
  };
  const parts: Record<SettingsPage, () => JSX.Element> = {
    scanning: () => (
      <DeskPart id="set-scan">
        <List>
          <DeskRow
            id="set-interval"
            label={t("desk.ivL")}
            {...(issue("runIntervalMinutes") ? { help: t("desktab.refused") } : {})}
            controls={[
              { kind: "select", name: "runIntervalMinutes", value: interval, options: intervals },
            ]}
          />
          {ROWS.map((row) => {
            const own = "help" in row ? row.help : undefined;
            const text =
              row.key === "summariesPerRun" && fewPages && !issue(row.key)
                ? t("desk.bgPages", { pages: String(pages), need: String(summaries * 2) })
                : help(row.key, own);
            const control: DeskRowControl = {
              kind: "number",
              name: row.key,
              value: value(row.key),
              ...("min" in row ? { min: row.min } : {}),
              ...("step" in row ? { step: row.step } : {}),
              ...(issue(row.key) ? { invalid: true } : {}),
            };
            return (
              <DeskRow
                id={`set-${row.key}`}
                label={t(row.label)}
                {...("unit" in row ? { unit: t(row.unit) } : {})}
                {...("fixed" in row ? { fixed: t(row.fixed) } : {})}
                {...(text === undefined ? {} : { help: text })}
                controls={[control]}
              />
            );
          })}
          <DeskRow
            id="set-belongMode"
            label={t("desk.bmL")}
            help={issue("belongMode") ? t("desktab.refused") : t("desk.bmH")}
            controls={[
              {
                kind: "select",
                name: "belongMode",
                value: value("belongMode"),
                options: BELONG_MODES.map((m) => ({ value: m.value, label: t(m.label) })),
              },
            ]}
          />
          <DeskRow
            id="set-languages"
            label={t("desk.lgL")}
            fixed={t("desk.lgE")}
            {...(issue("languages") ? { help: t("desktab.refused") } : {})}
            controls={[
              {
                kind: "checks",
                name: "languages",
                options: SITE_LANGUAGES.filter((l) => l !== "en").map((l) => ({
                  value: l,
                  label: LANGUAGE_NAMES[l],
                  checked: languagesNow.includes(l),
                })),
              },
            ]}
          />
        </List>
      </DeskPart>
    ),
    sources: () => (
      <DeskPart id="set-groups">
        <DeskFind
          id="find-groups"
          label={t("desktab.groupsFind")}
          placeholder={t("desktab.groupsFindHint")}
          rows={data.groups.map((g) => `group-${g.id}`)}
          count={STRINGS[lang]["desktab.groupsCount"]}
          words={dicranumWords(lang)}
        />
        <List>
          {data.groups.map((g) => (
            <DeskRow
              id={`group-${g.id}`}
              label={g.name}
              unit={t("desktab.groupUnit")}
              controls={[
                {
                  kind: "switch",
                  name: "group",
                  value: g.id,
                  checked: g.enabled,
                  text: t("counters.on"),
                },
                {
                  kind: "number",
                  name: `interval:${g.id}`,
                  value: refused?.submitted[`interval:${g.id}`] ?? g.minIntervalMinutes,
                  min: 0,
                },
              ]}
            />
          ))}
        </List>
      </DeskPart>
    ),
    counters: () => (
      <DeskPart id="set-counters">
        <List>
          {COUNTERS.map((c) => {
            const refusedOn = refused?.submitted[c.on];
            const on = refusedOn === undefined ? current[c.on] === true : refusedOn === "true";
            const bad = issue(c.id) || issue(c.on);
            return (
              <DeskRow
                id={`set-${c.id}`}
                label={c.name}
                unit={t(c.cookies ? "counters.cookies" : "counters.noCookies")}
                help={bad ? t(issue(c.on) ? "counters.needsId" : "desktab.refused") : t(c.line)}
                controls={[
                  {
                    kind: "text",
                    name: c.id,
                    value: value(c.id),
                    label: t(c.idLabel),
                    ...(bad ? { invalid: true } : {}),
                  },
                  { kind: "switch", name: c.on, checked: on, text: t("counters.on") },
                ]}
              />
            );
          })}
        </List>
      </DeskPart>
    ),
    queue: () => (
      <DeskPart id="set-queue">
        <List>{MAIL_ROWS.map((row) => numberRow(row))}</List>
      </DeskPart>
    ),
    retention: () => (
      <DeskPart id="set-keep">
        <List>{KEEP_ROWS.map((row) => numberRow(row))}</List>
      </DeskPart>
    ),
  };
  return (
    <>
      <NoticeLine notice={state.notice} />
      <form class="stack" method="post" action={TAB_PATHS.settings}>
        {hidden({
          version,
          page,
          ...(page === "sources" ? { groups: data.groups.map((g) => g.id).join(",") } : {}),
        })}
        {parts[page]()}
        <div class="form-foot DeskShell-save">
          <Button type="submit" kind="main">
            {t("desk.save")}
          </Button>
          <Button href="/admin/settings">{t("desk.hist")}</Button>
        </div>
      </form>
    </>
  );
}

export function modelsTab(t: Translate, data: DeskData, state: TabState): JSX.Element {
  const { current, version } = data.settings;
  const providers = providersOf(current);
  return (
    <>
      <NoticeLine notice={state.notice} />
      <DeskPart
        id="set-providers"
        note={providers.length === 0 ? t("desktab.noProviders") : t("desk.pvN")}
      >
        {data.setup === undefined
          ? null
          : chainWarnings(t, data.setup).map((w) => <Alert tone="bad">{w}</Alert>)}
        {providers.length === 0 ? null : (
          <List label={t("desk.pvT")}>
            {providers.map((p, k) => (
              <Item
                start={k + 1}
                title={p.name}
                note={lines([
                  p.model,
                  p.apiKeyRef === undefined
                    ? t("desktab.noKey")
                    : t("desktab.key", { ref: p.apiKeyRef }),
                ])}
              />
            ))}
          </List>
        )}
      </DeskPart>
      {data.setup === undefined ? null : (
        <>
          <DeskPart
            id="set-chains"
            title={t("desktab.useDefaults")}
            note={t("desktab.useDefaultsN")}
          >
            <form method="post" action={TAB_PATHS.chains}>
              {hidden({ version })}
              <Button type="submit">{t("desktab.useDefaults")}</Button>
            </form>
          </DeskPart>
          <DeskPart id="set-summaries" title={t("setup.oneT")}>
            {summariesForm(t, data.setup, state.summaries, "settings")}
          </DeskPart>
        </>
      )}
    </>
  );
}

const topicTitle = (topic: Pick<DeskTopic, "titles" | "name">, lang: Language) => {
  const title = pick(topic.titles, lang);
  return title === undefined ? { text: topic.name } : { text: title.text, lang: title.lang };
};

export const topicHref = (query: string, extra: Record<string, string> = {}) =>
  `${DESK}/topics?${new URLSearchParams({ q: query, ...extra }).toString()}`;

export const deleteHref = (query: Record<string, string>) =>
  `${DESK}/delete?${new URLSearchParams(query).toString()}`;

const STEPS = [
  { do: "merge", label: "desk.tp1" },
  { do: "split", label: "desk.tp2" },
  { do: "rename", label: "desk.tp3" },
  { do: "move", label: "desk.tp4" },
] as const satisfies readonly { do: TopicStep["do"]; label: StringKey }[];

const IMAGE_STEP = { do: "image", label: "desk.tpImg" } as const satisfies {
  do: TopicStep["do"];
  label: StringKey;
};

const DELETE_STEP = { do: "delete", label: "desk.tp5" } as const satisfies {
  do: TopicStep["do"];
  label: StringKey;
};

const DELETE_KINDS = [
  { value: "both", label: "desk.dlK.both" },
  { value: "echo", label: "desk.dlK.echo" },
  { value: "wave", label: "desk.dlK.wave" },
] as const satisfies readonly { value: DeskDeleteFilter["kind"]; label: StringKey }[];

export function deleteFilterFields(filter: DeskDeleteFilter): Record<string, string> {
  return {
    dq: String(filter.quietDays),
    dk: filter.kind,
    ...(filter.groupId === undefined ? {} : { dg: filter.groupId }),
  };
}

export function readDeleteFilter(get: (name: string) => string | null): DeskDeleteFilter | null {
  const days = get("dq");
  if (days === null || !/^\d+$/.test(days.trim())) return null;
  const kind = get("dk");
  const group = get("dg") ?? "";
  return {
    quietDays: Number(days.trim()),
    kind: kind === "echo" || kind === "wave" ? kind : "both",
    ...(group === "" ? {} : { groupId: group }),
  };
}

function deletableLine(t: Translate, topic: DeskDeletableList["topics"][number]): string {
  const line = t("desktab.dlItem", {
    name: topic.name,
    echoes: topic.echoCount,
    date: when(topic.lastSeenAt),
  });
  return topic.wave ? `${line} · ${t("desktab.dlWave")}` : line;
}

function DeleteSection(props: { t: Translate; data: DeskData }): JSX.Element {
  const { t, data } = props;
  const current = data.deleting;
  const filter = current?.filter ?? { quietDays: 30, kind: "both" as const };
  const max = Number(data.settings.current.deskDeleteTopicsMax ?? 0) || 0;
  return (
    <DeskPart id="delete-part">
      <form class="stack" method="get" action={`${DESK}/delete`}>
        <List>
          <DeskRow
            id="delete-quiet"
            label={t("desk.dlQ")}
            unit={t("desk.rvU")}
            controls={[{ kind: "number", name: "dq", value: filter.quietDays, min: 1 }]}
          />
          <DeskRow
            id="delete-kind"
            label={t("desk.dlK")}
            controls={[
              {
                kind: "select",
                name: "dk",
                value: filter.kind,
                options: DELETE_KINDS.map((k) => ({ value: k.value, label: t(k.label) })),
              },
            ]}
          />
          <DeskRow
            id="delete-group"
            label={t("desk.dlG")}
            help={t("desk.dlGH")}
            controls={[
              {
                kind: "select",
                name: "dg",
                value: filter.groupId ?? "",
                options: [
                  { value: "", label: t("desk.dlG.any") },
                  ...data.groups.map((g) => ({ value: g.id, label: g.name })),
                ],
              },
            ]}
          />
        </List>
        <div class="form-foot">
          <Button type="submit">{t("desktab.find")}</Button>
        </div>
      </form>
      {current === undefined ? null : current.found.total === 0 ? (
        <p>{t("desktab.dlNone")}</p>
      ) : (
        <form class="stack" method="post" action={TAB_PATHS.delete}>
          {hidden({ ...deleteFilterFields(current.filter), step: "preview" })}
          <p>
            {t("desktab.dlCount", {
              total: current.found.total,
              echoes: current.found.echoes,
              shown: current.found.topics.length,
            })}
          </p>
          <DeskChecks
            id="delete-topics"
            label={t("desk.dlField")}
            name="topic"
            options={current.found.topics.map((x) => ({
              value: x.id,
              label: deletableLine(t, x),
              checked: true,
            }))}
          />
          <div class="form-foot">
            <Button type="submit" name="pick" value="checked">
              {t("desktab.dlChecked")}
            </Button>
            <Button type="submit" name="pick" value="all">
              {t("desktab.dlAll", { max })}
            </Button>
          </div>
        </form>
      )}
    </DeskPart>
  );
}

function ChecksSection(props: {
  t: Translate;
  lang: Language;
  data: DeskData;
}): JSX.Element | null {
  const { t, lang, data } = props;
  const checks = data.checks;
  if (checks === undefined) return null;
  const mode = data.settings.current.belongMode;
  return (
    <>
      <DeskPart
        id="checks"
        note={t(
          mode === "apply"
            ? "desktab.ckApply"
            : mode === "off"
              ? "desktab.ckOff"
              : "desktab.ckRecord",
        )}
      >
        <p>
          {t("desktab.ckCount", {
            days: checks.days,
            checked: checks.checked,
            off: checks.off,
            restored: checks.restored,
          })}
        </p>
      </DeskPart>
      {checks.topics.map((topic) => {
        const title = topicTitle(topic, lang);
        const open = topic.echoes.filter((e) => e.state !== "restored");
        const back = topic.echoes.filter((e) => e.state === "restored");
        return (
          <DeskPart
            id={`checks-${topic.id}`}
            title={
              <a
                href={topicHref(topic.slug)}
                {...(title.lang === undefined ? {} : { lang: title.lang })}
              >
                {title.text}
              </a>
            }
            {...(topic.doubtful ? { note: t("desktab.ckDoubt") } : {})}
          >
            {open.length === 0 ? null : (
              <form class="stack" method="post" action={TAB_PATHS.restore}>
                {hidden({ topic: topic.id })}
                <DeskChecks
                  id={`check-${topic.id}`}
                  label={t("desktab.ckL")}
                  name="echo"
                  options={open.map((e) => ({
                    value: e.id,
                    label: `${e.title} · ${e.group} · ${t(
                      e.state === "removed" ? "desktab.ckRemoved" : "desktab.ckRecorded",
                    )}`,
                    lang: e.lang,
                  }))}
                />
                <div class="form-foot">
                  <Button type="submit">{t("desktab.ckB")}</Button>
                </div>
              </form>
            )}
            {back.length === 0 ? null : (
              <List>
                {back.map((e) => (
                  <Item
                    title={<span lang={e.lang}>{e.title}</span>}
                    note={e.group}
                    end={<Badge>{t("desktab.ckRestored")}</Badge>}
                  />
                ))}
              </List>
            )}
          </DeskPart>
        );
      })}
    </>
  );
}

function DeletePreview(props: { t: Translate; preview: DeletionPreview }): JSX.Element {
  const { t, preview } = props;
  const { found, max } = preview;
  const taken = Math.min(found.total, max);
  const more = found.total - taken;
  return (
    <DeskPreview
      title={t("desktab.dlPreview")}
      note={t("desk.dlN")}
      action={TAB_PATHS.delete}
      fields={[...preview.fields, { name: "step", value: "send" }]}
      button={t("desktab.dlB")}
      back={{ href: preview.back, label: t("desktab.back") }}
    >
      <p>
        {more > 0
          ? t("desktab.dlWillMore", { topics: taken, more })
          : t("desktab.dlWill", { topics: found.total, echoes: found.echoes })}
      </p>
      <List>
        {found.topics.map((x) => (
          <Item title={deletableLine(t, x)} />
        ))}
      </List>
    </DeskPreview>
  );
}

export function topicChange(
  t: Translate,
  lang: Language,
  step: TopicStep,
  topic: DeskTopic,
  into: DeskTopic | null,
): string | null {
  const name = topicTitle(topic, lang).text;
  if (step.do === "merge" && into !== null) {
    return t("desktab.mergeP", {
      from: name,
      count: topic.echoCount,
      into: topicTitle(into, lang).text,
      slug: topic.slug,
    });
  }
  if (step.do === "split" && (step.echoes ?? []).length > 0) {
    return t("desktab.splitP", { count: (step.echoes ?? []).length, topic: name });
  }
  if (step.do === "move" && into !== null) {
    const echo = topic.echoes.find((e) => e.id === step.echoes?.[0]);
    if (echo === undefined) return null;
    return t("desktab.moveP", { echo: echo.title, from: name, into: topicTitle(into, lang).text });
  }
  return null;
}

function StepForm(props: {
  t: Translate;
  query: string;
  topic: DeskTopic;
  step: TopicStep;
}): JSX.Element {
  const { t, query, topic, step } = props;
  const base = { q: query, topic: topic.id, do: step.do };
  if (step.do === "delete") {
    return (
      <form class="form" method="post" action={TAB_PATHS.delete}>
        {hidden({ q: query, topic: topic.id, pick: "checked", step: "preview" })}
        <p>{t("desktab.dlOne", { name: topic.name, count: topic.echoCount })}</p>
        <div class="form-foot">
          <Button type="submit">{t("desktab.next")}</Button>
        </div>
      </form>
    );
  }
  if (step.do === "image") {
    return (
      <form class="form" method="post" action={TAB_PATHS.topic}>
        {hidden({ ...base, step: "send" })}
        <p>{t("desktab.imageI")}</p>
        <div class="form-foot">
          <Button type="submit" name="hidden" value="1" kind="main">
            {t("desktab.imageHide")}
          </Button>
          <Button type="submit" name="hidden" value="0">
            {t("desktab.imageShow")}
          </Button>
        </div>
      </form>
    );
  }
  if (step.do === "rename") {
    return (
      <form class="form" method="post" action={TAB_PATHS.topic}>
        {hidden({ ...base, step: "send" })}
        <DeskField
          id="topic-name"
          name="name"
          label={t("desktab.newName")}
          value={step.name ?? topic.name}
          required
        />
        <div class="form-foot">
          <Button type="submit" kind="main">
            {t("desktab.renameB")}
          </Button>
        </div>
      </form>
    );
  }
  const echoes = topic.echoes.map((e) => ({
    value: e.id,
    label: `${e.title} · ${e.group}`,
    lang: e.lang,
  }));
  return (
    <form class="form" method="post" action={TAB_PATHS.topic}>
      {hidden({ ...base, step: "preview" })}
      {step.do === "split" ? (
        <>
          <DeskChecks
            id="topic-echoes"
            label={t("desktab.splitL")}
            name="echo"
            options={echoes.map((e) => ({
              ...e,
              checked: (step.echoes ?? []).includes(e.value),
            }))}
          />
          <DeskField
            id="topic-split-name"
            name="name"
            label={t("desktab.splitName")}
            value={step.name ?? ""}
          />
        </>
      ) : null}
      {step.do === "move" ? (
        <DeskField
          id="topic-echo"
          name="echo"
          label={t("desktab.moveL")}
          value={step.echoes?.[0] ?? echoes[0]?.value}
          options={echoes}
        />
      ) : null}
      {step.do === "merge" || step.do === "move" ? (
        <DeskField
          id="topic-into"
          name="into"
          label={t(step.do === "merge" ? "desktab.intoL" : "desktab.moveInto")}
          value={step.into ?? ""}
          required
        />
      ) : null}
      <div class="form-foot">
        <Button type="submit">{t("desktab.next")}</Button>
      </div>
    </form>
  );
}

export function topicsTab(
  t: Translate,
  lang: Language,
  data: DeskData,
  state: TabState,
  into: DeskTopic | null,
): JSX.Element {
  const { query, topics } = data;
  if (state.deletion !== undefined) return <DeletePreview t={t} preview={state.deletion} />;
  const typed = state.topic;
  const chosen = typed === undefined ? undefined : topics.find((x) => x.id === typed.step.topic);
  if (typed?.preview === true && chosen !== undefined) {
    const change = topicChange(t, lang, typed.step, chosen, into);
    if (change !== null) {
      const fields: { name: string; value: string }[] = [
        { name: "q", value: query },
        { name: "topic", value: chosen.id },
        { name: "do", value: typed.step.do },
        { name: "step", value: "send" },
        ...(typed.step.into === undefined ? [] : [{ name: "into", value: typed.step.into }]),
        ...(typed.step.name === undefined ? [] : [{ name: "name", value: typed.step.name }]),
        ...(typed.step.echoes ?? []).map((e) => ({ name: "echo", value: e })),
      ];
      return (
        <DeskPreview
          title={t("desktab.topicPreview")}
          note={t("desk.tpN")}
          action={TAB_PATHS.topic}
          fields={fields}
          button={t("desktab.apply")}
          back={{
            href: topicHref(query, { topic: chosen.id, do: typed.step.do }),
            label: t("desktab.back"),
          }}
        >
          <p>{change}</p>
        </DeskPreview>
      );
    }
  }
  const one = topics.length === 1 ? topics[0] : undefined;
  const recent = chosen ?? one;
  return (
    <>
      <NoticeLine notice={state.notice} />
      <DeskPart id="topic-part">
        <form class="form" method="get" action={`${DESK}/topics`}>
          <DeskField id="topic-find" name="q" type="search" label={t("desk.tpF")} value={query} />
          <div class="form-foot">
            <Button type="submit">{t("desktab.find")}</Button>
          </div>
        </form>
        {query !== "" && topics.length === 0 ? <p>{t("desktab.tpNone", { query })}</p> : null}
        {topics.length === 0 ? null : (
          <List>
            {topics.map((topic) => {
              const title = topicTitle(topic, lang);
              return (
                <Item
                  title={
                    <span {...(title.lang === undefined ? {} : { lang: title.lang })}>
                      {title.text}
                    </span>
                  }
                  note={lines([
                    t("desktab.tpMeta", {
                      echoes: topic.echoCount,
                      sources: topic.sourceCount,
                      slug: topic.slug,
                    }),
                    ...(topic.deletable ? [] : [t("desktab.dlKept")]),
                  ])}
                  end={[
                    ...STEPS,
                    ...(data.settings.current.newsImages === true ? [IMAGE_STEP] : []),
                    ...(topic.deletable ? [DELETE_STEP] : []),
                  ].map((s) => (
                    <Button href={topicHref(query, { topic: topic.id, do: s.do })} size="small">
                      {t(s.label)}
                    </Button>
                  ))}
                />
              );
            })}
          </List>
        )}
        {chosen === undefined || typed === undefined ? null : (
          <StepForm t={t} query={query} topic={chosen} step={typed.step} />
        )}
      </DeskPart>
      {recent === undefined || recent.edits.length === 0 ? null : (
        <DeskPart id="topic-edits" title={t("desk.tpR")}>
          <List>
            {recent.edits.map((e) => (
              <Item title={t(`desktab.edit.${e.kind}`, { date: when(e.at), editor: e.editor })} />
            ))}
          </List>
        </DeskPart>
      )}
    </>
  );
}

export function checksTab(
  t: Translate,
  lang: Language,
  data: DeskData,
  state: TabState,
): JSX.Element {
  return (
    <>
      <NoticeLine notice={state.notice} />
      <ChecksSection t={t} lang={lang} data={data} />
    </>
  );
}

export function deleteTab(t: Translate, data: DeskData, state: TabState): JSX.Element {
  if (state.deletion !== undefined) return <DeletePreview t={t} preview={state.deletion} />;
  return (
    <>
      <NoticeLine notice={state.notice} />
      <DeleteSection t={t} data={data} />
    </>
  );
}

export function correctionsTab(
  t: Translate,
  lang: Language,
  data: DeskData,
  state: TabState,
  now: number,
): JSX.Element {
  const typed = state.correction;
  if (typed?.preview === true) {
    const { form } = typed;
    const text = { lang: form.lang, text: form.note };
    return (
      <DeskPreview
        title={t("desktab.preview")}
        note={t(form.action === "correct" ? "desktab.previewFix" : "desktab.previewRetract")}
        action={TAB_PATHS.correction}
        fields={Object.entries({ ...form, step: "send" }).map(([name, value]) => ({
          name,
          value,
        }))}
        button={t("desk.fxB")}
        back={{ href: `${DESK}/corrections`, label: t("desktab.back") }}
      >
        {form.action === "correct" ? (
          <Notice
            title={t("summary.correction", { when: when(now) })}
            text={text}
            kept={t("summary.correction.kept")}
          />
        ) : (
          <SummaryNotice
            kind="withdrawn"
            lead={t("summary.withdrawn", { when: when(now) })}
            text={text}
          />
        )}
      </DeskPreview>
    );
  }
  if (data.summaries.length === 0) {
    return (
      <>
        <NoticeLine notice={state.notice} />
        <DeskPart id="fix" note={t("desktab.fxNone")} />
      </>
    );
  }
  const form = typed?.form;
  return (
    <>
      <NoticeLine notice={state.notice} />
      <DeskPart id="fix">
        <form class="form" method="post" action={TAB_PATHS.correction}>
          {hidden({ step: "preview" })}
          <DeskField
            id="fix-summary"
            name="summary"
            label={t("desk.fxS")}
            value={form?.summary ?? data.summaries.find((s) => !s.withdrawn)?.id}
            options={data.summaries.map((s) => ({
              value: s.id,
              label: t(s.withdrawn ? "desktab.fxRetracted" : "desktab.fxSv", {
                title: pick(s.titles, lang)?.text ?? s.slug,
                version: s.version,
              }),
            }))}
          />
          <RadioGroup
            id="fix-action"
            name="action"
            label={t("desk.fxA")}
            value={signal<string>(form?.action ?? "correct")}
            options={[
              { value: "correct", label: t("desk.fxA1") },
              { value: "withdraw", label: t("desk.fxA2") },
            ]}
          />
          <DeskField
            id="fix-lang"
            name="lang"
            label={t("desktab.noteLang")}
            value={form?.lang ?? lang}
            options={LANGUAGES.map((l) => ({ value: l, label: LANGUAGE_NAMES[l] }))}
          />
          <DeskField
            id="fix-note"
            name="note"
            type="textarea"
            label={t("desk.fxNL")}
            value={form?.note ?? ""}
          />
          <div class="form-foot">
            <Button type="submit" kind="main">
              {t("desk.fxB")}
            </Button>
          </div>
        </form>
      </DeskPart>
    </>
  );
}

function trouble(scan: DeskScan): number {
  const steps = [scan.failedStep, scan.retryFailed].filter((s) => s !== null).length;
  const calls = scan.models.reduce((sum, m) => sum + m.invalid + m.error, 0);
  const left = scan.summarize?.failed ?? 0;
  return steps * 1_000_000 + scan.failed.length + calls + left;
}

function scanRow(t: Translate, scan: DeskScan): DeskTableRow {
  const lines = [
    ...(scan.failed.length === 0
      ? []
      : [t("desktab.rnMissed", { groups: scan.failed.join(", ") })]),
    ...(scan.failedStep === null ? [] : [t("desktab.rnStep", scan.failedStep)]),
    ...scan.models.flatMap((m) => {
      const task =
        m.task === "assign"
          ? t("desktab.rnTaskAssign")
          : m.task === "summarize"
            ? t("desktab.rnTaskSummarize")
            : m.task;
      const counts = t("desktab.rnModels", {
        task,
        ok: m.ok,
        invalid: m.invalid,
        error: m.error,
        fallbacks: m.fallbacks,
      });
      if (m.failures.length === 0) return [counts];
      const list = m.failures.map((f) => t("desktab.rnFailure", f)).join(t("desktab.rnFailSep"));
      return [counts, t("desktab.rnFailures", { task, list })];
    }),
    ...(scan.summarize === null || scan.summarize.failed === 0
      ? []
      : [t("desktab.rnLeft", scan.summarize)]),
    ...(scan.retries === 0 || scan.retriedAt === null
      ? []
      : [
          t("desktab.rtLine", {
            count: scan.retries,
            editor: scan.retriedBy ?? "",
            at: when(scan.retriedAt),
          }),
        ]),
    ...(scan.retrying ? [t("desktab.rtWaiting")] : []),
    ...(scan.retryFailed === null ? [] : [t("desktab.rtFailed", { step: scan.retryFailed })]),
  ];
  return {
    id: scan.slot,
    cells: {
      at: { value: scan.startedAt, text: when(scan.startedAt).replace(" UTC", "") },
      state: {
        value:
          scan.status === "running" || scan.retrying
            ? t("desktab.rnRunning")
            : scan.status === "done"
              ? t("desk.rnD")
              : t("desktab.rnFailed"),
      },
      groups: { value: scan.groups },
      echoes: { value: scan.newEchoes },
      summaries: { value: scan.summaries },
      notes: { value: trouble(scan), lines },
    },
  };
}

export function scansTab(
  t: Translate,
  lang: Language,
  data: DeskData,
  state: TabState = {},
): JSX.Element {
  if (data.scans.length === 0) return <DeskPart id="scan-part" note={t("desktab.rnNone")} />;
  const retryable = data.scans.find((scan) => scan.retryable);
  return (
    <>
      <NoticeLine notice={state.notice} />
      <DeskPart id="scan-part">
        {retryable === undefined ? null : (
          <form class="stack" method="post" action={TAB_PATHS.retry}>
            {hidden({ slot: retryable.slot })}
            <p>{t("desktab.rtN", { slot: when(retryable.startedAt) })}</p>
            <div class="form-foot">
              <Button type="submit">{t("desktab.rtB")}</Button>
            </div>
          </form>
        )}
        <DeskTable
          id="scans"
          label={t("desk.rnT")}
          columns={[
            { key: "at", label: t("desktab.rnC.at"), nowrap: true },
            { key: "state", label: t("desktab.rnC.state") },
            { key: "groups", label: t("desktab.rnC.groups"), align: "end" },
            { key: "echoes", label: t("desktab.rnC.echoes"), align: "end" },
            { key: "summaries", label: t("desktab.rnC.summaries"), align: "end" },
            { key: "notes", label: t("desktab.rnC.notes") },
          ]}
          rows={data.scans.map((scan) => scanRow(t, scan))}
          search={{ label: t("desktab.search"), placeholder: t("desktab.rnFind") }}
          choice={{ column: "state", label: t("desktab.rnC.state") }}
          words={{ ...dicranumWords(lang), none: t("desktab.noRow") }}
        />
      </DeskPart>
    </>
  );
}
