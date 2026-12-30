import type { Settings } from "@bd/contracts";
import type { MailTransport, TcpConnect } from "@bd/ports";
import { cloudflareTransport, type EmailSendingBinding } from "./cloudflare.ts";
import { smtpConfig, smtpTransport } from "./smtp.ts";

export interface TransportSources {
  secret: (name: string) => string | undefined;
  connect?: TcpConnect;
  emailBinding?: EmailSendingBinding;
}

export function transportFor(
  settings: Pick<Settings, "mailDelivery">,
  sources: TransportSources,
): MailTransport | null {
  switch (settings.mailDelivery) {
    case "smtp": {
      const config = smtpConfig(sources.secret);
      return config && sources.connect ? smtpTransport(config, sources.connect) : null;
    }
    case "cloudflare":
      return sources.emailBinding ? cloudflareTransport(sources.emailBinding) : null;
    default:
      return null;
  }
}
