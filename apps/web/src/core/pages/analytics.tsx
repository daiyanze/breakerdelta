/** @jsxImportSource dicranum */
import { PLAUSIBLE_CLOUD_SCRIPT, type SiteMeta, UMAMI_CLOUD_SCRIPT } from "@bd/contracts";
import { ConsentBar } from "@bd/ui/patterns";
import type { JSX } from "dicranum/jsx-runtime";
import { pathIn } from "../languages.ts";
import type { RouteContext } from "../routes.ts";
import { translator } from "../strings/index.ts";
import { PRIVACY_PATH } from "./footer.tsx";

export const UMAMI_SCRIPT = UMAMI_CLOUD_SCRIPT;
export const PLAUSIBLE_SCRIPT = PLAUSIBLE_CLOUD_SCRIPT;

export function siteAnalytics(
  ctx: Pick<RouteContext, "lang">,
  meta: Pick<SiteMeta, "analytics" | "languages" | "defaultLanguage"> &
    Partial<Pick<SiteMeta, "counterScripts">>,
): JSX.Element | null {
  const { umami, plausible, googleAnalytics } = meta.analytics;
  const scripts = meta.counterScripts ?? { umami: UMAMI_SCRIPT, plausible: PLAUSIBLE_SCRIPT };
  if (umami === null && plausible === null && googleAnalytics === null) return null;
  const t = translator(ctx.lang);
  const others = [umami === null ? null : "Umami", plausible === null ? null : "Plausible"].filter(
    (n): n is string => n !== null,
  );
  const why =
    others.length === 2
      ? t("consent.why")
      : others.length === 1
        ? t("consent.why.one", { name: others[0] ?? "" })
        : t("consent.why.none");
  return (
    <>
      {umami === null ? null : <script defer src={scripts.umami} data-website-id={umami} />}
      {plausible === null ? null : <script defer src={scripts.plausible} data-domain={plausible} />}
      {googleAnalytics === null ? null : (
        <ConsentBar
          label={t("consent.label")}
          question={t("consent.question")}
          why={why}
          privacy={{ href: pathIn(PRIVACY_PATH, ctx.lang, meta), label: t("consent.privacy") }}
          allow={t("consent.allow")}
          no={t("consent.no")}
          links={{
            ask: t("consent.link.ask"),
            allowed: t("consent.link.allowed"),
            declined: t("consent.link.declined"),
          }}
          measurementId={googleAnalytics}
        />
      )}
    </>
  );
}
