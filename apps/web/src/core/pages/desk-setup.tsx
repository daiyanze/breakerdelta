/** @jsxImportSource dicranum */

import type { Language } from "@bd/contracts";
import type { DeskNameRefusal, DeskSignInMethod, DeskSetup as SetupState } from "@bd/ports";
import { DeskChecks, DeskField, DeskSetup, type DeskSetupStep } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import { Alert, Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { type Translate, translator } from "../strings/index.ts";
import { DESK_PATH, deskBar } from "./desk.tsx";
import { siteHead } from "./head.tsx";
import {
  chainWarnings,
  MODELS_PATH,
  presetName,
  SETUP_NAME_PATH,
  SETUP_SCAN_PATH,
  SETUP_SOURCES_PATH,
  SOURCES_PATH,
  type SummariesOutcome,
  seconds,
  summariesForm,
} from "./setup-summaries.tsx";

export {
  MODELS_PATH,
  SETUP_NAME_PATH,
  SETUP_SCAN_PATH,
  SETUP_SOURCES_PATH,
  SETUP_SUMMARIES_PATH,
  type SummariesOutcome,
} from "./setup-summaries.tsx";

const METHOD_NAMES = {
  local: "desk.ac1",
  password: "setup.pwd",
  access: "desk.ac3",
  proxy: "desk.ac4",
} as const;

export interface SetupView {
  account: string;
  canSignOut: boolean;
  method: DeskSignInMethod;
  setup: SetupState;
  summaries?: SummariesOutcome;
  name?: { reason: DeskNameRefusal; typed: string };
}

const change = (t: Translate, href: string) => <a href={href}>{t("setup.chg")}</a>;

export function deskSetupPage(lang: Language, view: SetupView): JSX.Element {
  const t = translator(lang);
  const { setup } = view;
  const groupsOn = setup.groups.filter((g) => g.enabled).length;
  const done = [
    true,
    setup.name !== null,
    setup.summaries !== null,
    setup.sources,
    setup.firstScan === "done",
  ];
  const now = done.indexOf(false);
  const state = (i: number) => (done[i] ? "done" : i === now ? "now" : "todo");
  const status = (i: number) =>
    done[i] ? t("setup.done") : i === now ? t("setup.now", { n: i + 1 }) : t("setup.todo");
  const step = (i: number, title: string, children: JSX.Element): DeskSetupStep => ({
    state: state(i),
    status: status(i),
    title,
    children,
  });

  const choice = setup.summaries?.choice;
  const chosenPreset = setup.presets.find((p) => p.id === choice);
  const summariesDone =
    choice === undefined ? null : (
      <>
        <p>
          {choice === "settings"
            ? t("setup.inSettings")
            : choice !== "none" && chosenPreset?.keyRef != null && setup.keys === "file"
              ? t("setup.kept", { provider: presetName(t, setup, choice) })
              : choice === "none"
                ? presetName(t, setup, choice)
                : t("setup.chosen", { provider: presetName(t, setup, choice) })}{" "}
          {change(t, MODELS_PATH)}
        </p>
        {view.summaries?.ok === true ? (
          <Alert tone="good">{t("setup.ok", { seconds: seconds(view.summaries.ms) })}</Alert>
        ) : null}
      </>
    );

  const warnings = chainWarnings(t, setup).map((w) => <Alert tone="bad">{w}</Alert>);

  const scanBody = (() => {
    if (state(4) !== "now") return <p>{t("setup.s4d")}</p>;
    if (setup.firstScan === "running") {
      return (
        <>
          <p role="status">{t("setup.running")}</p>
          <div class="form-foot">
            <Button href={DESK_PATH}>{t("setup.check")}</Button>
          </div>
        </>
      );
    }
    return (
      <>
        <p>{setup.firstScan === "failed" ? t("setup.failed") : t("setup.s4d")}</p>
        <form method="post" action={SETUP_SCAN_PATH}>
          <Button type="submit" kind="main">
            {setup.firstScan === "failed" ? t("setup.again") : t("setup.s4")}
          </Button>
        </form>
      </>
    );
  })();

  const steps: DeskSetupStep[] = [
    step(
      0,
      t("setup.s1"),
      <p>
        {t(METHOD_NAMES[view.method])} {change(t, "/admin/access")}
      </p>,
    ),
    step(
      1,
      t("setup.name"),
      setup.name !== null ? (
        <p>
          {t("setup.named", { name: setup.name })} {change(t, "/admin/settings")}
        </p>
      ) : state(1) === "now" ? (
        <>
          <p>{t("setup.nameD")}</p>
          <form class="form" method="post" action={SETUP_NAME_PATH}>
            <DeskField
              id="setup-name"
              name="name"
              label={t("setup.nameLabel")}
              value={view.name?.typed ?? ""}
              required
              {...(view.name === undefined ? {} : { "aria-invalid": "true" })}
            />
            {view.name === undefined ? null : (
              <Alert tone="bad">{t(`setup.fail.name_${view.name.reason}`)}</Alert>
            )}
            <div class="form-foot">
              <Button type="submit" kind="main">
                {t("setup.save")}
              </Button>
            </div>
          </form>
        </>
      ) : (
        <p>{t("setup.nameD")}</p>
      ),
    ),
    step(
      2,
      t("setup.s2"),
      <>
        {summariesDone ??
          (state(2) === "now" ? (
            <>
              <p>{t("setup.s2d")}</p>
              {summariesForm(t, setup, view.summaries, "setup")}
            </>
          ) : (
            <p>{t("setup.s2d")}</p>
          ))}
        {warnings}
      </>,
    ),
    step(
      3,
      t("setup.s3"),
      setup.sources ? (
        <p>
          {t("setup.groupsOn", { on: groupsOn, total: setup.groups.length })}{" "}
          {change(t, SOURCES_PATH)}
        </p>
      ) : state(3) === "now" ? (
        <>
          <p>{t("setup.s3d", { count: groupsOn })}</p>
          <form class="form" method="post" action={SETUP_SOURCES_PATH}>
            <DeskChecks
              id="setup-groups"
              label={t("setup.groupsLabel")}
              name="group"
              options={setup.groups.map((g) => ({
                value: g.id,
                label: g.name,
                checked: g.enabled,
              }))}
            />
            <div class="form-foot">
              <Button type="submit" kind="main">
                {t("setup.save")}
              </Button>
            </div>
          </form>
        </>
      ) : (
        <p>{t("setup.s3d", { count: groupsOn })}</p>
      ),
    ),
    step(4, t("setup.s4"), scanBody),
  ];

  return (
    <Document lang={lang} skip={t("skip.main")} title={t("setup.bar")} head={siteHead()}>
      {deskBar(lang, view)}
      <main class="page" id={MAIN_ID} tabindex={-1}>
        <DeskSetup
          title={t("setup.title")}
          intro={t("setup.intro")}
          cat={t("setup.cat")}
          catLabel={t("setup.catLabel")}
          steps={steps}
          note={t("setup.note")}
        />
      </main>
    </Document>
  );
}
