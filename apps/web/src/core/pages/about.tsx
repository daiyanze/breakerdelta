/** @jsxImportSource dicranum */
import { SettingsSchema, type SiteMeta } from "@bd/contracts";
import {
  AboutComic,
  DataLinks,
  IndependentSources,
  PageHero,
  RunYourOwn,
  WaveHeight,
  WhoDoesWhat,
} from "@bd/ui/patterns";
import { Document, MAIN_ID } from "@bd/ui/runtime";
import type { JSX } from "dicranum/jsx-runtime";
import { FEED_PATH } from "../files.ts";
import { pathIn } from "../languages.ts";
import type { RouteContext } from "../routes.ts";
import { type Translate, translator } from "../strings/index.ts";
import { REPOSITORY, siteFooter } from "./footer.tsx";
import { pageLanguages } from "./head.tsx";
import { pageMasthead } from "./masthead.tsx";
import { DATA_PATH, SOURCES_ID } from "./sources.tsx";
import { pageStrip } from "./strip.tsx";
import { whatItIs } from "./what-it-is.ts";

export const ABOUT_PATH = "/about";

const DEFAULTS = {
  halfLifeHours: SettingsSchema.shape.halfLifeHours.parse(undefined),
  waveThreshold: SettingsSchema.shape.waveThreshold.parse(undefined),
  calmAfterDays: SettingsSchema.shape.calmAfterDays.parse(undefined),
};

const LOCAL_COMMAND = "bun install && bun run local";
const GUIDES = `${REPOSITORY}#two-ways-to-run`;

function aboutMain(meta: SiteMeta, ctx: RouteContext, t: Translate): JSX.Element {
  const hours = DEFAULTS.halfLifeHours;
  return (
    <>
      <PageHero title={t("about.title")} text={whatItIs(meta, t)} />
      <AboutComic
        echo={{
          title: t("about.echo.title"),
          text: t("about.echo.text"),
          art: t("about.echo.art"),
        }}
        wave={{
          title: t("about.wave.title"),
          text: t("about.wave.text"),
          art: t("about.wave.art"),
        }}
      />
      <WaveHeight
        id="height"
        anchor="height"
        name={t("about.height.name")}
        note={t("about.height.note")}
        parts={[
          { name: t("about.height.echoes"), text: t("about.height.echoes.text") },
          { name: t("about.height.sources"), text: t("about.height.sources.text") },
          { name: t("about.height.attention"), text: t("about.height.attention.text") },
          { name: t("about.height.freshness"), text: t("about.height.freshness.text", { hours }) },
        ]}
        chart={{
          label: t("about.height.chart", { hours, twice: hours * 2 }),
          first: t("about.height.hours", { hours }),
          second: t("about.height.hours", { hours: hours * 2 }),
        }}
        caption={t("about.height.caption", { days: DEFAULTS.calmAfterDays })}
      />
      <IndependentSources
        id="independent"
        name={t("about.independent.name")}
        text={t("about.independent.text")}
        roles={[
          {
            name: t("about.independent.origin"),
            text: t("about.independent.origin.text"),
            kind: "origin",
          },
          {
            name: t("about.independent.pickup"),
            text: t("about.independent.pickup.text"),
            kind: "pickup",
          },
        ]}
        rule={t("about.independent.rule", { count: DEFAULTS.waveThreshold })}
        link={{
          href: `${pathIn(DATA_PATH, ctx.lang, meta)}#${SOURCES_ID}`,
          text: t("about.independent.link"),
        }}
      />
      <WhoDoesWhat
        id="who"
        anchor="who"
        name={t("about.who.name")}
        note={t("about.who.note")}
        model={{
          title: t("about.who.model"),
          items: [t("about.who.model.name"), t("about.who.model.summary")],
        }}
        code={{
          title: t("about.who.code"),
          items: [t("about.who.code.wave"), t("about.who.code.height")],
          note: t("about.who.code.note"),
        }}
      />
      <RunYourOwn
        id="own"
        anchor="own"
        name={t("about.own.name")}
        note={t("about.own.note")}
        link={{ href: REPOSITORY, text: t("about.own.link") }}
        ways={[
          {
            title: t("about.own.machine"),
            text: t("about.own.machine.text"),
            command: LOCAL_COMMAND,
            link: { href: GUIDES, text: t("about.own.machine.link") },
          },
          {
            title: t("about.own.cloud"),
            text: t("about.own.cloud.text"),
            link: { href: GUIDES, text: t("about.own.cloud.link") },
          },
        ]}
      />
      <DataLinks
        id="open"
        anchor="open"
        name={t("about.open.name")}
        note={t("about.open.note")}
        items={[
          {
            title: t("about.open.atom"),
            text: t("about.open.atom.text"),
            href: pathIn(FEED_PATH, ctx.lang, meta),
          },
          {
            title: t("about.open.api"),
            text: t("about.open.api.text"),
            href: `${REPOSITORY}/issues/68`,
          },
          {
            title: t("about.open.data"),
            text: t("about.open.data.text"),
            href: `${REPOSITORY}/issues/85`,
          },
          ...(meta.mail.enabled
            ? [{ title: t("about.open.mail"), text: t("about.open.mail.text") }]
            : []),
        ]}
      />
    </>
  );
}

export async function aboutPage(ctx: RouteContext): Promise<{ document: JSX.Element }> {
  const [meta, edition] = await Promise.all([ctx.queries.siteMeta(), ctx.queries.edition()]);
  const t = translator(ctx.lang);
  const title = `${t("nav.about")} · ${meta.siteName}`;
  const languages = pageLanguages(ctx, meta, {
    title,
    description: whatItIs(meta, t),
    node: { "@type": "AboutPage" },
  });
  return {
    document: (
      <Document
        sheet
        lang={ctx.lang}
        skip={t("skip.main")}
        title={title}
        head={languages.head}
        data={languages.data}
      >
        {pageMasthead({
          lang: ctx.lang,
          site: meta,
          here: ctx.url.origin,
          current: "about",
          name: meta.siteName,
          strip: pageStrip(ctx, meta, edition, languages.menu),
        })}
        <main class="page" id={MAIN_ID} tabindex={-1}>
          {aboutMain(meta, ctx, t)}
        </main>
        {siteFooter(ctx, meta, edition)}
      </Document>
    ),
  };
}
