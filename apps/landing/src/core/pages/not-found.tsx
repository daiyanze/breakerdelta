/** @jsxImportSource dicranum */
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
