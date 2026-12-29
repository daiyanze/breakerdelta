import type { DeskEditor } from "@bd/ports";
import { ACCESS_HEADER, accessEmail } from "./access.ts";
import type { DeskConfig } from "./config.ts";
import { cookie, SESSION_COOKIE, validSession } from "./session.ts";

export type Admission =
  | { kind: "in"; editor: DeskEditor }
  | { kind: "sign-in" }
  | { kind: "not-this-machine" }
  | { kind: "unlisted"; account: string }
  | { kind: "closed" };

export const THIS_MACHINE = "this-machine";
export const PASSWORD_EDITOR = "password";

const FORWARDED = [
  "forwarded",
  "x-forwarded-for",
  "x-real-ip",
  "cf-connecting-ip",
  "true-client-ip",
];

export function isLoopback(address: string | null): boolean {
  if (address === null) return false;
  const a = address.toLowerCase().replace(/^\[|\]$/g, "");
  if (a === "::1" || a === "0:0:0:0:0:0:0:1") return true;
  const v4 = a.startsWith("::ffff:") ? a.slice(7) : a;
  return /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v4);
}

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isLoopbackHost(request: Request): boolean {
  const names = [new URL(request.url).hostname];
  const header = request.headers.get("host");
  if (header !== null) {
    try {
      names.push(new URL(`http://${header}`).hostname);
    } catch {
      return false;
    }
  }
  return names.every((name) => LOOPBACK_HOSTS.has(name.toLowerCase()));
}

function same(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export interface GateInput {
  request: Request;
  config: DeskConfig;
  clientAddress: string | null;
  now: number;
  fetch: typeof fetch;
}

export async function admit(input: GateInput): Promise<Admission> {
  const { request, config } = input;
  switch (config.method) {
    case "local": {
      const forwarded = FORWARDED.some((h) => request.headers.has(h));
      if (forwarded || !isLoopback(input.clientAddress) || !isLoopbackHost(request)) {
        return { kind: "not-this-machine" };
      }
      return { kind: "in", editor: { id: THIS_MACHINE, method: "local" } };
    }
    case "password": {
      const ok = await validSession(cookie(request, SESSION_COOKIE), config.password, input.now);
      if (!ok) return { kind: "sign-in" };
      return { kind: "in", editor: { id: PASSWORD_EDITOR, method: "password" } };
    }
    case "access": {
      const email = await accessEmail(request.headers.get(ACCESS_HEADER), {
        team: config.team,
        aud: config.aud,
        now: input.now,
        fetch: input.fetch,
      });
      if (email === null) return { kind: "closed" };
      if (!config.editors.includes(email.toLowerCase()))
        return { kind: "unlisted", account: email };
      return { kind: "in", editor: { id: email.toLowerCase(), method: "access" } };
    }
    case "proxy": {
      if (!same(request.headers.get("x-desk-proxy-secret") ?? "", config.secret)) {
        return { kind: "closed" };
      }
      const user = request.headers.get(config.header)?.trim() ?? "";
      if (user === "") return { kind: "closed" };
      if (!config.editors.includes(user.toLowerCase())) return { kind: "unlisted", account: user };
      return { kind: "in", editor: { id: user.toLowerCase(), method: "proxy" } };
    }
    case "closed":
      return { kind: "closed" };
  }
}
