import { LanguageSchema } from "@bd/contracts";
import { ARCHIVE_PATH, archiveDayPath } from "./pages/archive-path.ts";

export type OldAddress = { kind: "moved"; location: string } | { kind: "gone" };

const PREFIX = new RegExp(`^/(${LanguageSchema.options.join("|")})(?=/)`);

const OLD_EDITION = /^\/edition\/(\d{4}-\d{2}-\d{2})-(?:morning|evening|None|pilot)$/;

const MOVED: Readonly<Record<string, string>> = {
  "/track-record": "/",
  "/rising": "/",
  "/categories": "/",
  "/landing": "/",
  "/submit": "/about",
  "/atom.xml": "/feed.xml",
};

const MOVED_SECTIONS: readonly (readonly [string, string])[] = [
  ["/category/", "/"],
  ["/level/", "/"],
];

const GONE = new Set(["/api/editions", "/api/record"]);
const GONE_DATA = /^\/data\/[^/]+\.json$/;

function moved(path: string): string | null | "gone" {
  if (GONE.has(path) || GONE_DATA.test(path)) return "gone";
  const own = MOVED[path];
  if (own !== undefined) return own;
  for (const [section, to] of MOVED_SECTIONS) {
    if (path.startsWith(section) || path === section.slice(0, -1)) return to;
  }
  const edition = OLD_EDITION.exec(path)?.[1];
  if (edition !== undefined) return archiveDayPath(edition);
  if (/^\/source-[^/]+$/.test(path)) return "/data";
  return null;
}

export function oldAddress(pathname: string, method: string): OldAddress | null {
  const prefix = PREFIX.exec(pathname)?.[1];
  const rest = prefix === undefined ? pathname : pathname.slice(prefix.length + 1);
  if (rest === `${ARCHIVE_PATH}/`) {
    if (method !== "GET" && method !== "HEAD") return null;
    return {
      kind: "moved",
      location: prefix === undefined ? ARCHIVE_PATH : `/${prefix}${ARCHIVE_PATH}`,
    };
  }
  const path = rest.length > 1 && rest.endsWith("/") ? rest.slice(0, -1) : rest;
  const to = moved(path);
  if (to === "gone") return { kind: "gone" };
  if (to === null || (method !== "GET" && method !== "HEAD")) return null;
  const location = prefix === undefined ? to : `/${prefix}${to}`;
  return { kind: "moved", location };
}
