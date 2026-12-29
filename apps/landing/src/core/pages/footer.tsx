/** @jsxImportSource dicranum */
import { type Language, SettingsSchema } from "@bd/contracts";
import { Footer, type FooterSubscribe } from "@bd/ui/patterns";
import type { JSX } from "dicranum/jsx-runtime";
import type { Beat } from "../beats.ts";
import { pathIn } from "../languages.ts";
import { beatPath, docsIn, REPOSITORY, X_ACCOUNT } from "../links.ts";
import { translator } from "../strings/index.ts";
import { mailBeats, SIGNUP_PATH, type SignupResult } from "../subscribe.ts";
import { NAME } from "./masthead.tsx";

export const PRIVACY_PATH = "/privacy";
export const TERMS_PATH = "/terms";
export const ABOUT_PATH = "/about";

export interface FooterContext {
  lang: Language;
  beat: Beat;
  now: number;
}

export interface SignupFormContext {
  lang: Language;
  beats: readonly Beat[];
  result?: SignupResult;
  now: number;
}

export function landingFooter(ctx: FooterContext): JSX.Element {
  const { lang, beat } = ctx;
  const t = translator(lang);
  const on = (path: string) => beatPath(beat.origin, path, lang);
  const about = (section: string) => `${on(ABOUT_PATH)}#${section}`;
  const year = new Date(ctx.now).getUTCFullYear();
  return (
    <Footer
      navLabel={t("footer.nav")}
      brand={{ name: NAME, line: t("landing.tagline") }}
      columns={[
        {
          title: t("footer.col.read"),
          links: [
            { href: on("/"), label: t("nav.front") },
            { href: on("/data"), label: t("nav.sources") },
          ],
        },
        {
          title: t("footer.col.subscribe"),
          links: [{ href: on("/feed.xml"), label: t("footer.feed") }],
        },
        {
          title: t("footer.col.data"),
          links: [
            { href: about("open"), label: t("footer.api") },
            { href: about("own"), label: t("footer.own") },
            { href: docsIn(lang), label: t("footer.docs") },
            { href: REPOSITORY, label: t("footer.github") },
          ],
        },
        {
          title: t("footer.col.about"),
          links: [
            { href: on(ABOUT_PATH), label: t("footer.about") },
            { href: about("height"), label: t("footer.scoring") },
            { href: on(PRIVACY_PATH), label: t("footer.privacy") },
            { href: on(TERMS_PATH), label: t("footer.terms") },
          ],
        },
        {
          title: t("footer.col.follow"),
          links: [{ href: X_ACCOUNT, label: t("footer.x") }],
        },
      ]}
      art={t("footer.art")}
      notes={[t("landing.copyright", { year }), t("footer.open")]}
    />
  );
}

export function signupForm(ctx: SignupFormContext): FooterSubscribe | null {
  const choices = mailBeats(ctx.beats);
  const first = choices[0];
  if (first === undefined) return null;
  const { lang, result } = ctx;
  const t = translator(lang);
  return {
    action: pathIn(SIGNUP_PATH, lang),
    label: t("footer.subscribe"),
    placeholder: t("footer.email"),
    button: t("footer.submit"),
    sending: t("footer.sending"),
    invalid: t("footer.invalid"),
    since: String(ctx.now),
    trap: t("footer.trap"),
    privacy: {
      href: beatPath(first.origin, PRIVACY_PATH, lang),
      text: t("footer.privacy.link"),
    },
    ...(choices.length < 2
      ? {}
      : {
          choice: {
            label: t("landing.subscribe.beat"),
            name: "beat",
            options: choices.map((b) => ({ value: b.slug, label: b.name[lang] })),
            ...(result === undefined ? {} : { value: result.beat }),
          },
        }),
    ...(result === undefined ? {} : { value: result.value, answer: answerOf(result, lang) }),
  };
}

const LINK_HOURS = String(SettingsSchema.shape.pendingDeleteHours.parse(undefined));

function answerOf(result: SignupResult, lang: Language): NonNullable<FooterSubscribe["answer"]> {
  const t = translator(lang);
  if (result.outcome === "sent") {
    return {
      kind: "sent",
      title: t("footer.sent.title"),
      text: t("footer.sent.text", { address: result.value, hours: LINK_HOURS }),
      again: { href: pathIn("/", lang), text: t("footer.again") },
    };
  }
  if (result.outcome === "invalid") return { kind: "invalid" };
  return { kind: "failed", text: t("footer.failed"), retry: t("footer.retry") };
}
