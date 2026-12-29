/** @jsxImportSource dicranum */
import { Band } from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import { translator } from "../strings/index.ts";
import { siteHead } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";

export function placeholderPage(): { document: JSX.Element } {
  const t = translator("en");
  return {
    document: (
      <Document sheet lang="en" skip={t("skip.main")} title="Breaker Delta" head={siteHead()}>
        {pageMasthead({ lang: "en", current: "front", name: "Breaker Delta", heading: true })}
        <main class="page" id={MAIN_ID} tabindex={-1}>
          <Band id="scaffold" name={t("scaffold.name")}>
            <p>{t("scaffold.text")}</p>
          </Band>
        </main>
      </Document>
    ),
  };
}
