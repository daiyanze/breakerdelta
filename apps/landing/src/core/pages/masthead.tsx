/** @jsxImportSource dicranum */
/**
 * The landing page's masthead (owner, 2026-12-28; ADR 0026, sections 6 to
 * 8): the nameplate (`LandingNameplate`) in a `<header class="page">` that
 * each page puts outside its `<main>`, so the skip link skips it. It has no
 * section links: the front page is one newspaper page, and its index names
 * the beats, the reports and the docs. The tools are the language menu,
 * each language's front page, and the theme switch.
 */
/**
 * The landing page's masthead (ADR 0026, sections 6 to 8; #484, #534): the
 * compact `Masthead` in a `<header class="page">` that each page puts
 * outside its `<main>`, so the skip link skips it. Its first four links go
 * to the front page's sections: as bare anchors on the front page itself,
 * and as the front page's address with the anchor on any other page (the
 * 404 page). The fifth goes to the docs site in the page's language (owner,
 * 2026-12-13), the address the footer's "Docs" link has. The tools are the language menu, each language's front page, and
 * the theme switch.
 */
import { LANGUAGE_TAGS, type Language } from "@bd/contracts";
import { LandingNameplate, LanguageMenu } from "@bd/ui/patterns";
import { ThemeSwitch } from "@bd/ui/primitives";
import type { JSX } from "dicranum/jsx-runtime";
import { LANGUAGES, pathIn } from "../languages.ts";
import { LANGUAGE_NAMES, translator } from "../strings/index.ts";

/** The product's name, the wordmark, in every language. */
export const NAME = "Breaker Delta";

export interface MastheadOptions {
  /**
   * The front page: the mascots stand on the name, and the dateline shows
   * with this day (epoch ms, read in UTC). Without it (the 404 page, whose
   * own picture holds the mascots) the name stands alone.
   */
  front?: { now: number };
}

/** The nameplate in a `<header>` before `<main>`, with the language menu and the theme switch. */
export function landingMasthead(lang: Language, options: MastheadOptions = {}): JSX.Element {
  const t = translator(lang);
  const tag = LANGUAGE_TAGS[lang];
  const day = options.front === undefined ? undefined : new Date(options.front.now);
  const words = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(tag, { timeZone: "UTC", ...o });
  return (
    <header class="page">
      <LandingNameplate
        home={pathIn("/", lang)}
        name={NAME}
        mascots={day !== undefined}
        {...(day === undefined
          ? {}
          : {
              dateline: {
                edition: t("landing.tagline"),
                month: words({ month: "short" }).format(day),
                day: String(day.getUTCDate()),
                date: words({ dateStyle: "full" }).format(day),
                dateTime: day.toISOString().slice(0, 10),
                note: t("landing.front.note"),
              },
            })}
      >
        <LanguageMenu
          label={t("language.menu", { language: LANGUAGE_NAMES[lang] })}
          links={LANGUAGES.map((l) => ({
            href: pathIn("/", l),
            lang: LANGUAGE_TAGS[l],
            name: LANGUAGE_NAMES[l],
            current: l === lang,
          }))}
        />
        <ThemeSwitch toDark={t("theme.toDark")} toLight={t("theme.toLight")} />
      </LandingNameplate>
    </header>
  );
}
