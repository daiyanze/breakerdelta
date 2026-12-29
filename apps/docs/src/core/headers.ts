import { THEME_SCRIPT_HASH } from "@bd/ui/runtime";

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  `script-src 'self' ${THEME_SCRIPT_HASH}`,
  "script-src-attr 'none'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join("; ");

export const BASELINE_HEADERS: Readonly<Record<string, string>> = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
  "content-security-policy": CONTENT_SECURITY_POLICY,
};

export const AGENT_LINK_HEADER = '</llms.txt>; rel="alternate"; type="text/markdown"';

export function withBaseline(res: Response): Response {
  const headers = new Headers(res.headers);
  for (const [name, value] of Object.entries(BASELINE_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  if (headers.get("content-type")?.startsWith("text/html") === true && !headers.has("link")) {
    headers.set("link", AGENT_LINK_HEADER);
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}
