import type { MailOutcome, MailTransport, OutgoingMail } from "@bd/ports";

export interface EmailSendingBinding {
  send(message: {
    from: { email: string; name: string };
    to: string;
    subject: string;
    html: string;
    text: string;
    headers: Record<string, string>;
  }): Promise<{ messageId: string }>;
}

const BOUNCE = new Set(["E_RECIPIENT_SUPPRESSED"]);

export function cloudflareTransport(binding: EmailSendingBinding): MailTransport {
  return {
    name: "cloudflare",
    async send(mail: OutgoingMail): Promise<MailOutcome> {
      try {
        await binding.send({
          from: mail.from,
          to: mail.to,
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          headers: { ...mail.headers },
        });
        return { kind: "sent" };
      } catch (err) {
        const code = (err as { code?: unknown }).code;
        const error = typeof code === "string" && /^E_[A-Z_]+$/.test(code) ? code : "send failed";
        return BOUNCE.has(error) ? { kind: "bounced", error } : { kind: "retry", error };
      }
    },
    async close() {},
  };
}
