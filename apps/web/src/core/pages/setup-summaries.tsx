/** @jsxImportSource dicranum */

import type { DeskSetupFailure, DeskSetup as SetupState } from "@bd/ports";
import { DeskField } from "@bd/ui/patterns";
import { Alert, Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import type { Translate } from "../strings/index.ts";

export const SETUP_NAME_PATH = "/admin/setup/name";
export const SETUP_SUMMARIES_PATH = "/admin/setup/summaries";
export const SETUP_SOURCES_PATH = "/admin/setup/sources";
export const SETUP_SCAN_PATH = "/admin/setup/scan";
export const MODELS_PATH = "/admin/models";
export const SOURCES_PATH = "/admin/sources";

export type SummariesOutcome =
  | { ok: true; ms: number }
  | { ok: false; reason: DeskSetupFailure | "unknown"; preset: string };

export function seconds(ms: number): string {
  return (Math.round(ms / 100) / 10).toFixed(1);
}

export function presetName(t: Translate, setup: SetupState, id: string): string {
  if (id === "none") return t("setup.none");
  if (id === "recommended") return t("setup.rec");
  const preset = setup.presets.find((p) => p.id === id);
  return preset?.name ?? t("setup.loc");
}

export function chainWarnings(t: Translate, setup: SetupState): string[] {
  return setup.chains.flatMap((c) => {
    if (c.usable > 0) return [];
    if (c.task === "assign")
      return [t(c.providers === 0 ? "desktab.emptyAssign" : "desktab.keylessAssign")];
    return [t(c.providers === 0 ? "desktab.emptySummarize" : "desktab.keylessSummarize")];
  });
}

export function summariesForm(
  t: Translate,
  setup: SetupState,
  outcome: SummariesOutcome | undefined,
  back: "setup" | "settings",
): JSX.Element {
  const failed = outcome !== undefined && !outcome.ok;
  const picked = failed ? outcome.preset : (setup.summaries?.choice ?? setup.presets[0]?.id);
  const failure =
    failed && outcome.reason !== "no_key"
      ? t(`setup.fail.${outcome.reason}`)
      : failed
        ? t("setup.fail.no_key")
        : null;
  return (
    <form class="form" method="post" action={SETUP_SUMMARIES_PATH}>
      <input type="hidden" name="back" value={back} />
      <DeskField
        id={`${back}-provider`}
        name="preset"
        label={t("setup.prov")}
        value={picked}
        options={[
          ...setup.presets.map((p) => ({ value: p.id, label: presetName(t, setup, p.id) })),
          { value: "none", label: t("setup.none") },
        ]}
      />
      {recommendedKeys(t, setup)}
      {setup.keys === "file" ? (
        <DeskField
          id={`${back}-key`}
          name="key"
          type="password"
          label={t("setup.key")}
          autocomplete="off"
          spellcheck="false"
          {...(failure === null ? {} : { "aria-invalid": "true" })}
        />
      ) : (
        <>
          <p>{t("setup.secret")}</p>
          <ul>
            {setup.presets
              .filter((p) => p.keyRef !== null)
              .map((p) => (
                <li>
                  {p.name}: <code>{p.keyRef}</code>
                </li>
              ))}
          </ul>
        </>
      )}
      {failure === null ? null : <Alert tone="bad">{failure}</Alert>}
      {outcome?.ok === true ? (
        <Alert tone="good">{t("setup.ok", { seconds: seconds(outcome.ms) })}</Alert>
      ) : null}
      <p>{t("setup.skipNote")}</p>
      <div class="form-foot">
        <Button type="submit" kind="main">
          {t("setup.save")}
        </Button>
        {failed ? <Button type="submit">{t("setup.test")}</Button> : null}
        <Button type="submit" name="skip" value="1">
          {t("setup.skip")}
        </Button>
      </div>
    </form>
  );
}

function recommendedKeys(t: Translate, setup: SetupState): JSX.Element | null {
  const refs = setup.presets.find((p) => p.id === "recommended")?.keyRefs ?? [];
  if (refs.length === 0) return null;
  return (
    <>
      <p>{t("setup.recKeys")}</p>
      <ul>
        {refs.map((ref) => (
          <li>
            <code>{ref}</code>
          </li>
        ))}
      </ul>
    </>
  );
}
