/** @jsxImportSource dicranum */
/**
 * The 404 page (#488, #534), in the language of the address: the landing
 * page's masthead outside `<main>` (the language menu, the theme switch, the
 * sections' links on the front page), then `LandingNotFound` in
 * `<main class="page">`, with the page's margins: the "404" with the two
 * mascots in it, the heading, a line of text and two ways out, the landing
 * page's front page and the first live beat's (owner, 2026-12-28).
 */
import type { Language } from "@bd/contracts";
import { LandingNotFound } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import type { Beat } from "../beats.ts";
import { pathIn } from "../languages.ts";
import { beatFront } from "../links.ts";
import { translator } from "../strings/index.ts";
import { ICON_LINKS } from "./head.tsx";
import { landingMasthead } from "./masthead.tsx";

/** `beat` is the first live beat: the second way out. */
export function notFoundPage(lang: Language, beat: Beat): JSX.Element {
  const t = translator(lang);
  return (
    <Document
      lang={lang}
      title={`${t("notFound.page")} · Breaker Delta`}
      skip={t("skip.main")}
      head={
        <>
          <meta name="robots" content="noindex" />
          {ICON_LINKS.map((link) => (
            <link {...link} />
          ))}
        </>
      }
    >
      {landingMasthead(lang)}
      <main class="page" id={MAIN_ID} tabindex={-1}>
        <LandingNotFound
          title={t("landing.notFound.title")}
          text={t("landing.notFound.text")}
          home={{ href: pathIn("/", lang), text: t("notFound.home") }}
          beat={{
            href: beatFront(beat.origin, lang),
            text: t("landing.cta.beat", { beat: beat.name[lang] }),
          }}
          art={t("landing.notFound.art")}
        />
      </main>
    </Document>
  );
}
