import type { Language } from "@bd/contracts";
import { type Languages, preferredLanguage } from "../languages.ts";
import { cookie, deskCookie } from "./session.ts";

export const DESK_LANGUAGES: Languages = {
  languages: ["en", "zh", "zh-Hant", "ja"],
  defaultLanguage: "en",
};

export const LANGUAGE_COOKIE = "bd_desk_lang";

const KEEP_SECONDS = 365 * 24 * 60 * 60;

export function deskLanguageOf(value: unknown): Language | null {
  return DESK_LANGUAGES.languages.find((l) => l === value) ?? null;
}

export function deskLanguage(request: Request): Language {
  return (
    deskLanguageOf(cookie(request, LANGUAGE_COOKIE)) ??
    preferredLanguage(request.headers.get("accept-language"), DESK_LANGUAGES)
  );
}

export function languageCookie(lang: Language, request: Request, url: URL): string {
  return deskCookie(LANGUAGE_COOKIE, lang, request, url, KEEP_SECONDS);
}
