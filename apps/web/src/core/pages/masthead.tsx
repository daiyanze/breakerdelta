/** @jsxImportSource dicranum */
/**
 * The masthead every public page opens with: the newspaper nameplate
 * (`LandingNameplate` of `@bd/ui`; owner, 2026-12-28), filled from the
 * string tables in the page's language: the tools over the name, the
 * edition's dateline under it (`strip.tsx`), then the row of sections,
 * each link in that language too. Before it come the visit counters
 * switched on, and the cookie choice bar (#155). The one-row `Masthead`
 * (#110) stood here before, with a subscribe link; the page's own
 * subscribe forms are that now.
 */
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

/** The site's sections, in the masthead's order. */
export const SECTIONS = [
  { section: "front", path: "/", label: "nav.front" },
  { section: "reports", path: REPORTS_PATH, label: "nav.reports" },
  { section: "data", path: "/data", label: "nav.data" },
  // The search is a page of the paper, in the row (owner's prototype, 2026-12-28).
  { section: "search", path: "/search", label: "search.name" },
] as const satisfies readonly { section: string; path: string; label: StringKey }[];

/**
 * A page's section. The about page has no link in the navigation (owner,
 * 2026-12-28: the front page, the categories, the back issues, the data);
 * the footer links to it.
 */
export type Section = (typeof SECTIONS)[number]["section"] | "about";

export interface MastheadOptions {
  lang: Language;
  /**
   * The site's languages, which set each link's path; the placeholder has
   * none. With its visit counters (#155), they come first, right after the
   * skip link (`analytics.tsx`).
   */
  site?: Languages & { analytics?: SiteMeta["analytics"] } & Partial<Beats> &
    Partial<Pick<SiteMeta, "mail">>;
  /**
   * This site's origin, the request's: it marks this site's own beat in the
   * beat menu (#491). The menu shows when `site` lists another beat.
   */
  here?: string;
  /** The section the page belongs to, marked in the navigation. */
  current: Section | `section-${string}` | null;
  /** The wordmark: the site's name. */
  name: string;
  /**
   * The wordmark is the page's heading: the front page's. No line under it
   * says what the site is any more (owner, 2026-12-19): the about page and
   * the page's description do.
   */
  heading?: boolean;
  /**
   * The language menu and the theme switch, for a page without the date
   * strip. A page with the strip passes them to it and leaves this out, so
   * each control is on the page once.
   */
  tools?: Child;
  /**
   * The tools (`pageStrip`), in the masthead's row. The edition stood
   * there too until the owner took it off the header (2026-12-20).
   */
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
            // The front page, the news by section (the default categories, in their own order), then the rest.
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
