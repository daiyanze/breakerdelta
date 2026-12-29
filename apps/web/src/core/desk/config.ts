import type { DeskSignInMethod } from "@bd/ports";

export interface DeskVars {
  DESK_SIGN_IN?: string | undefined;
  DESK_PASSWORD?: string | undefined;
  DESK_EDITORS?: string | undefined;
  DESK_ACCESS_TEAM?: string | undefined;
  DESK_ACCESS_AUD?: string | undefined;
  DESK_PROXY_HEADER?: string | undefined;
  DESK_PROXY_SECRET?: string | undefined;
}

export type DeskConfig =
  | { method: "local" }
  | { method: "password"; password: string }
  | { method: "access"; team: string; aud: string; editors: readonly string[] }
  | { method: "proxy"; header: string; secret: string; editors: readonly string[] }
  | { method: "closed"; wanted: string };

export const DESK_METHODS: readonly DeskSignInMethod[] = ["local", "password", "access", "proxy"];

const TEAM = /^[a-z0-9-]+\.cloudflareaccess\.com$/;
const HEADER = /^[a-z0-9-]+$/;

const value = (v: string | undefined) => (v === undefined || v.trim() === "" ? null : v.trim());

function editors(v: string | undefined): string[] {
  return (v ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e !== "");
}

export function deskConfig(vars: DeskVars): DeskConfig {
  const wanted = value(vars.DESK_SIGN_IN)?.toLowerCase() ?? "local";
  switch (wanted) {
    case "local":
      return { method: "local" };
    case "password": {
      const password = vars.DESK_PASSWORD ?? "";
      return password === "" ? { method: "closed", wanted } : { method: "password", password };
    }
    case "access": {
      const team = value(vars.DESK_ACCESS_TEAM)?.toLowerCase() ?? "";
      const aud = value(vars.DESK_ACCESS_AUD);
      if (!TEAM.test(team) || aud === null) return { method: "closed", wanted };
      return { method: "access", team, aud, editors: editors(vars.DESK_EDITORS) };
    }
    case "proxy": {
      const header = (value(vars.DESK_PROXY_HEADER) ?? "x-forwarded-user").toLowerCase();
      const secret = value(vars.DESK_PROXY_SECRET);
      if (!HEADER.test(header) || secret === null) return { method: "closed", wanted };
      return { method: "proxy", header, secret, editors: editors(vars.DESK_EDITORS) };
    }
    default:
      return { method: "closed", wanted };
  }
}
