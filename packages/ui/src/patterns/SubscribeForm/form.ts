export type SubscribeAnswer =
  | {
      kind: "sent";
      title: string;
      text: string;
      again: { href: string; text: string };
    }
  | { kind: "invalid" }
  | {
      kind: "already";
      text: string;
      resend?: { action: string; text: string };
    }
  | {
      kind: "failed";
      text: string;
      retry: string;
    };

export type SubscribeState = "resting" | "sending" | SubscribeAnswer["kind"];

export interface SubscribeFormProps {
  id: string;
  action: string;
  label: string;
  placeholder: string;
  button: string;
  sending: string;
  invalid: string;
  value?: string;
  since?: string;
  trap?: string;
  privacy?: { href: string; text: string };
  art?: string;
  choice?: {
    label: string;
    name: string;
    options: readonly { value: string; label: string }[];
    value?: string;
  };
  reports?: {
    legend: string;
    options: readonly { value: string; label: string; note?: string }[];
    chosen?: readonly string[];
    stamp?: string;
  };
  answer?: SubscribeAnswer;
  start?: "sending";
}

export type SubscribeFieldProps = Omit<SubscribeFormProps, "answer"> & {
  answer?: Exclude<SubscribeAnswer, { kind: "sent" }>;
};

export function isEmailAddress(text: string): boolean {
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(text.trim());
}

export function onSubmit(value: string): "invalid" | "sending" {
  return isEmailAddress(value) ? "sending" : "invalid";
}
