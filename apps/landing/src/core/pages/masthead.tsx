/** @jsxImportSource dicranum */
import { LANGUAGE_TAGS, type Language } from "@bd/contracts";
import { LANGUAGES, pathIn } from "@bd/static-site";
import { LandingNameplate, LanguageMenu } from "@bd/ui/patterns";
import { ThemeSwitch } from "@bd/ui/primitives";
import type { JSX } from "dicranum/jsx-runtime";
import { LANGUAGE_NAMES, translator } from "../strings/index.ts";

export const NAME = "Breaker Delta";

export interface MastheadOptions {
  front?: { now: number };
}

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
