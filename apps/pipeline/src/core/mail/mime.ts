import type { OutgoingMail } from "@bd/ports";

const encoder = new TextEncoder();

function base64(text: string): string {
  let bin = "";
  for (const b of encoder.encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
}

function base64Lines(text: string): string {
  return (base64(text).match(/.{1,76}/g) ?? []).join("\r\n");
}

export function headerValue(value: string): string {
  const flat = value.replace(/[\r\n]+/g, " ");
  if (/^[\x20-\x7e]*$/.test(flat)) return flat;
  const words: string[] = [];
  let chunk = "";
  for (const ch of flat) {
    if (encoder.encode(chunk + ch).length > 45) {
      words.push(chunk);
      chunk = "";
    }
    chunk += ch;
  }
  if (chunk !== "") words.push(chunk);
  return words.map((w) => `=?UTF-8?B?${base64(w)}?=`).join("\r\n ");
}

function mailbox(name: string, email: string): string {
  if (name === "") return `<${email}>`;
  const shown = /^[\x20-\x7e]*$/.test(name)
    ? `"${name.replace(/["\\]/g, "\\$&")}"`
    : headerValue(name);
  return `${shown} <${email}>`;
}

const random = () => crypto.randomUUID().replace(/-/g, "");

export function buildMessage(mail: OutgoingMail, host: string, now = Date.now()): string {
  const boundary = `bd-${random()}`;
  const domain = mail.from.email.split("@")[1] ?? host;
  const headers: [string, string][] = [
    ["From", mailbox(mail.from.name, mail.from.email)],
    ["To", `<${mail.to}>`],
    ["Subject", headerValue(mail.subject)],
    ["Date", new Date(now).toUTCString().replace("GMT", "+0000")],
    ["Message-ID", `<${random()}@${domain}>`],
    ["MIME-Version", "1.0"],
    ...Object.entries(mail.headers).map(([k, v]): [string, string] => [k, headerValue(v)]),
    ["Content-Type", `multipart/alternative; boundary="${boundary}"`],
  ];
  const part = (type: string, body: string) =>
    [
      `--${boundary}`,
      `Content-Type: ${type}; charset=UTF-8`,
      "Content-Transfer-Encoding: base64",
      "",
      base64Lines(body),
    ].join("\r\n");
  return [
    ...headers.map(([k, v]) => `${k}: ${v}`),
    "",
    part("text/plain", mail.text),
    part("text/html", mail.html),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}
