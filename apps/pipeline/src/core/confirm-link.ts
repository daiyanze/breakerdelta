export type ConfirmCheck =
  | { ok: true; subscriberId: string }
  | { ok: false; reason: "expired" | "invalid" };

const encoder = new TextEncoder();

function base64url(bytes: Uint8Array): string {
  let text = "";
  for (const b of bytes) text += String.fromCharCode(b);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sign(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return base64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(payload))));
}

function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function makeConfirmToken(
  secret: string,
  subscriberId: string,
  now: number,
): Promise<string> {
  const payload = `${base64url(encoder.encode(subscriberId))}.${now.toString(36)}`;
  return `${payload}.${await sign(secret, payload)}`;
}

export async function checkConfirmToken(
  secret: string,
  token: string,
  now: number,
  hours: number,
): Promise<ConfirmCheck> {
  const parts = token.split(".");
  if (parts.length !== 3) return { ok: false, reason: "invalid" };
  const [id, made, mac] = parts as [string, string, string];
  if (!same(mac, await sign(secret, `${id}.${made}`))) return { ok: false, reason: "invalid" };
  const madeAt = Number.parseInt(made, 36);
  if (!Number.isFinite(madeAt) || madeAt > now) return { ok: false, reason: "invalid" };
  if (now - madeAt >= hours * 3_600_000) return { ok: false, reason: "expired" };
  const subscriberId = new TextDecoder().decode(
    Uint8Array.from(atob(id.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)),
  );
  return { ok: true, subscriberId };
}

const MANAGE = "manage";

function decodeId(id: string): string | null {
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(
      Uint8Array.from(atob(id.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)),
    );
  } catch {
    return null;
  }
}

export async function makeSubscriberToken(
  secret: string,
  subscriberId: string,
  key: string,
): Promise<string> {
  if (key === "") throw new Error("a subscriber token needs the row's key");
  const id = base64url(encoder.encode(subscriberId));
  return `${id}.${await sign(secret, `${MANAGE}.${id}.${key}`)}`;
}

export function subscriberTokenId(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2 || parts[0] === "") return null;
  return decodeId(parts[0] as string);
}

export async function checkSubscriberToken(
  secret: string,
  token: string,
  key: string,
): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 2 || key === "") return false;
  const [id, mac] = parts as [string, string];
  return id !== "" && same(mac, await sign(secret, `${MANAGE}.${id}.${key}`));
}
