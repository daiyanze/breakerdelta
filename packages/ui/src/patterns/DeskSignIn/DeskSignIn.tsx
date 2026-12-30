/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { Mascot } from "../Mascot/Mascot.tsx";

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

const ALERT_ID = "desk-sign-in-alert";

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

function Alert(props: { text: DeskSignInText }): JSX.Element {
  return (
    <p class="DeskSignIn-alert" id={ALERT_ID} role="alert">
      <svg class="DeskSignIn-icon" viewBox="0 0 18 18" aria-hidden="true">
        <path d="M9 2 L16.5 15.5 H1.5 Z" />
        <path d="M9 7 V10.5 M9 12.8 V13" />
      </svg>
      <span>{text(props.text)}</span>
    </p>
  );
}

export function DeskSignIn(props: DeskSignInProps): JSX.Element {
  const { password } = props;
  const alert = props.alert === undefined ? null : <Alert text={props.alert} />;
  return (
    <div class="DeskSignIn">
      <div class="DeskSignIn-art">
        <Mascot mascot="delta" pose="sitting" />
      </div>
      <div class="DeskSignIn-body">
        <h1 class="DeskSignIn-title">{props.title}</h1>
        {props.intro === undefined ? null : <p class="DeskSignIn-intro">{props.intro}</p>}
        {props.message === undefined ? null : (
          <p class="DeskSignIn-message">{text(props.message)}</p>
        )}
        {password === undefined ? (
          alert
        ) : (
          <form class="DeskSignIn-form" method="post" action={password.action}>
            {password.paused === true ? null : (
              <label class="DeskSignIn-label fld">
                {password.label}
                <input
                  type="password"
                  name={password.field}
                  autocomplete="current-password"
                  required
                  {...(password.invalid === true && alert !== null
                    ? { "aria-invalid": "true", "aria-describedby": ALERT_ID }
                    : {})}
                />
              </label>
            )}
            {alert}
            <Button
              type="submit"
              kind="main"
              {...(password.paused === true ? { disabled: true } : {})}
            >
              {password.button}
            </Button>
          </form>
        )}
        {props.go === undefined ? null : (
          <Button href={props.go.href} kind="main">
            {props.go.text}
          </Button>
        )}
        {props.note === undefined ? null : <p class="DeskSignIn-note">{props.note}</p>}
      </div>
    </div>
  );
}
