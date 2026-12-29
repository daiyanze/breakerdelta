/** @jsxImportSource dicranum */
import type { Child, JSX } from "dicranum/jsx-runtime";
import { MENU_ATTRIBUTE } from "../../runtime/menu.ts";

export interface DeskLanguage {
  lang: string;
  name: string;
  current: boolean;
}

export interface DeskBarProps {
  name: string;
  sub?: string;
  signedIn?: string;
  language: {
    label: string;
    action: string;
    field: string;
    options: readonly DeskLanguage[];
  };
  theme?: Child;
  signOut?: { action: string; label: string };
  back?: { href: string; label: string };
  plain?: boolean;
  open?: boolean;
}

export function DeskBar(props: DeskBarProps): JSX.Element {
  const { language } = props;
  const current = language.options.find((o) => o.current);
  return (
    <div class="DeskBar">
      <header class="DeskBar-bar">
        <div class="DeskBar-wrap">
          <span class="DeskBar-name">{props.name}</span>
          {props.sub === undefined ? null : <span class="DeskBar-sub">{props.sub}</span>}
          {props.signedIn === undefined ? null : (
            <span class="DeskBar-signed">{props.signedIn}</span>
          )}
          <details
            class="DeskBar-language"
            {...{ [MENU_ATTRIBUTE]: "" }}
            open={props.open === true}
          >
            <summary class="DeskBar-button" aria-label={language.label}>
              {props.plain === true ? null : (
                <svg class="DeskBar-icon" viewBox="0 0 18 18" aria-hidden="true">
                  <circle cx="9" cy="9" r="7" />
                  <path d="M2 9 H16 M9 2 C5.5 5.5 5.5 12.5 9 16 C12.5 12.5 12.5 5.5 9 2" />
                </svg>
              )}
              {current === undefined ? null : <span>{current.name}</span>}
            </summary>
            <form class="DeskBar-languages" method="post" action={language.action}>
              {language.options.map((o) => (
                <button
                  class="DeskBar-pick"
                  type="submit"
                  name={language.field}
                  value={o.lang}
                  lang={o.lang}
                  aria-pressed={o.current ? "true" : "false"}
                >
                  {o.name}
                </button>
              ))}
            </form>
          </details>
          {props.theme === undefined ? null : <span class="DeskBar-theme">{props.theme}</span>}
          {props.signOut === undefined ? null : (
            <form class="DeskBar-out" method="post" action={props.signOut.action}>
              <button class="DeskBar-link" type="submit">
                {props.signOut.label}
              </button>
            </form>
          )}
          {props.back === undefined ? null : (
            <a class="DeskBar-link" href={props.back.href}>
              {props.back.label}
            </a>
          )}
        </div>
      </header>
    </div>
  );
}
