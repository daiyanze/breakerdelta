import type { Language } from "@bd/contracts";
import { pathIn } from "@bd/static-site";

export const REPOSITORY = "https://github.com/daiyanze/breakerdelta";

export const beatPath = (origin: string, path: string, lang: Language): string =>
  origin + pathIn(path, lang);

export const DOCS = "https://docs.breakerdelta.com";

export const LANDING = "https://breakerdelta.com";

export const X_ACCOUNT = "https://x.com/daiyanze";

export const docsIn = (lang: Language): string => DOCS + pathIn("/", lang);

export const beatFront = (origin: string, lang: Language): string => beatPath(origin, "/", lang);

export const RUN_COMMAND = "bun install && bun run local";
