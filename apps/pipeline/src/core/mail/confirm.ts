import type { Language, Settings } from "@bd/contracts";
import type { MailOutcome, MailTransport } from "@bd/ports";
import { makeConfirmToken, makeSubscriberToken } from "../confirm-link.ts";
import { confirmEmail } from "../mail.ts";
import { MAIL_STRINGS } from "../mail-strings.ts";

export interface PendingReader {
  id: string;
  email: string;
  lang: Language;
  tokenKey: string;
}

export interface ConfirmMailDeps {
  transport: (settings: Settings) => MailTransport | null;
  secret: string;
  origin: string;
}

export async function sendConfirmMail(
  reader: PendingReader,
  settings: Settings,
  now: number,
  deps: ConfirmMailDeps,
): Promise<MailOutcome | null> {
  const transport = settings.mailFromAddress === "" ? null : deps.transport(settings);
  if (transport === null) return null;
  const confirm = await makeConfirmToken(deps.secret, reader.id, now);
  const manage = await makeSubscriberToken(deps.secret, reader.id, reader.tokenKey);
  const unsubscribeHref = `${deps.origin}/unsubscribe?token=${encodeURIComponent(manage)}`;
  const mail = await confirmEmail({
    lang: reader.lang,
    siteName: settings.siteName,
    origin: deps.origin,
    unsubscribeHref,
    href: `${deps.origin}/confirm?token=${encodeURIComponent(confirm)}`,
    hours: settings.pendingDeleteHours,
  });
  try {
    return await transport.send({
      from: { email: settings.mailFromAddress, name: settings.mailFromName || settings.siteName },
      to: reader.email,
      subject: MAIL_STRINGS[reader.lang].subject,
      html: mail.html,
      text: mail.text,
      headers: { "List-Unsubscribe": `<${unsubscribeHref}>` },
    });
  } finally {
    await transport.close();
  }
}
