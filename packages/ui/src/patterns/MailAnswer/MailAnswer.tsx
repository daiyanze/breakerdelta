/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { Mascot, type MascotProps } from "../Mascot/Mascot.tsx";

export interface MailAnswerAction {
  action: string;
  text: string;
  fields?: Readonly<Record<string, string>>;
  solid?: boolean;
}

export interface MailAnswerProps {
  id: string;
  title: string;
  heading: string;
  lead: string;
  note?: string;
  actions?: readonly MailAnswerAction[];
  home: { href: string; text: string };
  mascot: MascotProps;
}

export function MailAnswer(props: MailAnswerProps): JSX.Element {
  const headingId = `mail-answer-${props.id}`;
  const actions = props.actions ?? [];
  return (
    <div class="MailAnswer">
      <h1 class="MailAnswer-title">{props.title}</h1>
      <section class="MailAnswer-band" aria-labelledby={headingId}>
        <div class="MailAnswer-art">
          <Mascot {...props.mascot} />
        </div>
        <div class="MailAnswer-body">
          <h2 class="MailAnswer-heading" id={headingId}>
            {props.heading}
          </h2>
          <p class="MailAnswer-lead">{props.lead}</p>
          {props.note === undefined ? null : <p class="MailAnswer-note">{props.note}</p>}
          {actions.length === 0 ? null : (
            <div class="MailAnswer-actions">
              {actions.map((a) => (
                <form class="MailAnswer-action" method="post" action={a.action}>
                  {Object.entries(a.fields ?? {}).map(([name, value]) => (
                    <input type="hidden" name={name} value={value} />
                  ))}
                  <Button type="submit" {...(a.solid === true ? { kind: "main" as const } : {})}>
                    {a.text}
                  </Button>
                </form>
              ))}
            </div>
          )}
          <a class="MailAnswer-home" href={props.home.href}>
            {props.home.text}
          </a>
        </div>
      </section>
    </div>
  );
}
