/** @jsxImportSource dicranum */
import type { Language, SiteMeta } from "@bd/contracts";
import { BeatMenu, LandingNameplate } from "@bd/ui/patterns";
import type { Child, JSX } from "dicranum/jsx-runtime";
import { type Languages, pathIn } from "../languages.ts";
import { type StringKey, translator } from "../strings/index.ts";
import { siteAnalytics } from "./analytics.tsx";
import { type Beats, beatMenu } from "./beats.ts";
import { categoryName, NAMES, sectionPath } from "./categories.ts";
import { REPORTS_PATH } from "./reports-path.ts";
import type { PageStrip } from "./strip.tsx";

export const SECTIONS = [
  { section: "front", path: "/", label: "nav.front" },
  { section: "reports", path: REPORTS_PATH, label: "nav.reports" },
  { section: "data", path: "/data", label: "nav.data" },
  { section: "search", path: "/search", label: "search.name" },
] as const satisfies readonly { section: string; path: string; label: StringKey }[];

export type Section = (typeof SECTIONS)[number]["section"] | "about";

export interface MastheadOptions {
  lang: Language;
  site?: Languages & { analytics?: SiteMeta["analytics"] } & Partial<Beats> &
    Partial<Pick<SiteMeta, "mail">>;
  here?: string;
  current: Section | `section-${string}` | null;
  name: string;
  heading?: boolean;
  tools?: Child;
  strip?: PageStrip;
}

export function pageMasthead(o: MastheadOptions): JSX.Element {
  const t = translator(o.lang);
  const path = (p: string) => (o.site === undefined ? p : pathIn(p, o.lang, o.site));
  const analytics = o.site?.analytics;
  const menu = beatMenu(o.lang, o.site, o.here);
  const link = (s: (typeof SECTIONS)[number]) => ({
    href: path(s.path),
    label: t(s.label),
    current: s.section === o.current,
  });
  const counters =
    o.site === undefined || analytics === undefined
      ? null
      : siteAnalytics({ lang: o.lang }, { ...o.site, analytics });
  return (
    <>
      {counters}
      <header class="page">
        <LandingNameplate
          home={path("/")}
          name={o.name}
          heading={o.heading === true}
          {...(o.strip?.dateline === undefined ? {} : { dateline: o.strip.dateline })}
          nav={{
            label: t("nav.label"),
            links: [
              ...SECTIONS.slice(0, 1).map(link),
              ...Object.keys(NAMES).map((key) => ({
                href: path(sectionPath(key)),
                label: categoryName(key, t),
                current: o.current === `section-${key}`,
              })),
              ...SECTIONS.slice(1).map(link),
            ],
          }}
        >
          {menu === undefined ? null : <BeatMenu {...menu} />}
          {o.strip?.tools ?? o.tools}
        </LandingNameplate>
      </header>
    </>
  );
}
