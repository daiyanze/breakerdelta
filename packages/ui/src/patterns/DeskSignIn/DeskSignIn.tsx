/** @jsxImportSource dicranum */
import { Alert, Button, Field } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { DeskWelcome } from "../DeskWelcome/DeskWelcome.tsx";

export type DeskSignInText = string | readonly [before: string, name: string, after: string];

export interface DeskSignInPassword {
  action: string;
  field: string;
  label: string;
  button: string;
  invalid?: boolean;
  paused?: boolean;
}

export interface DeskSignInProps {
  title: string;
  intro?: string;
  message?: DeskSignInText;
  password?: DeskSignInPassword;
  alert?: DeskSignInText;
  go?: { href: string; text: string };
  note?: string;
}

function text(t: DeskSignInText): JSX.Element | string {
  if (typeof t === "string") return t;
  return (
    <>
      {t[0]}
      <strong>{t[1]}</strong>
      {t[2]}
    </>
  );
}

export function DeskSignIn(props: DeskSignInProps): JSX.Element {
  const { password } = props;
  const alert = props.alert === undefined ? null : <Alert tone="bad">{text(props.alert)}</Alert>;
  return (
    <DeskWelcome
      pose="sitting"
      title={props.title}
      {...(props.intro === undefined ? {} : { intro: props.intro })}
      {...(props.note === undefined ? {} : { note: props.note })}
    >
      {props.message === undefined ? null : <p>{text(props.message)}</p>}
      {password === undefined ? (
        alert
      ) : (
        <form class="form" method="post" action={password.action}>
          {password.paused === true ? null : (
            <Field
              id="desk-password"
              type="password"
              name={password.field}
              label={password.label}
              autocomplete="current-password"
              required
              {...(password.invalid === true ? { "aria-invalid": "true" } : {})}
            />
          )}
          {alert}
          <div class="form-foot">
            <Button
              type="submit"
              kind="main"
              {...(password.paused === true ? { disabled: true } : {})}
            >
              {password.button}
            </Button>
          </div>
        </form>
      )}
      {props.go === undefined ? null : (
        <div class="form-foot">
          <Button href={props.go.href} kind="main">
            {props.go.text}
          </Button>
        </div>
      )}
    </DeskWelcome>
  );
}
