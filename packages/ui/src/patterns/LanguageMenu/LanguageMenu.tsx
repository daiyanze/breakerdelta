/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { MENU_ATTRIBUTE } from "../../runtime/menu.ts";

export interface LanguageLink {
  href: string;
  lang: string;
  name: string;
  current: boolean;
}

export interface LanguageMenuProps {
  label: string;
  links: readonly LanguageLink[];
  open?: boolean;
}

export function LanguageMenu(props: LanguageMenuProps): JSX.Element {
  const current = props.links.find((l) => l.current);
  return (
    <div class="LanguageMenu">
      <details
        class="LanguageMenu-details"
        {...{ [MENU_ATTRIBUTE]: "" }}
        open={props.open === true}
      >
        <summary class="LanguageMenu-button" aria-label={props.label}>
          <svg class="LanguageMenu-icon" viewBox="0 0 18 18" aria-hidden="true">
            <circle cx="9" cy="9" r="7" />
            <path d="M2 9 H16 M9 2 C5.5 5.5 5.5 12.5 9 16 C12.5 12.5 12.5 5.5 9 2" />
          </svg>
          {current === undefined ? null : <span class="LanguageMenu-current">{current.name}</span>}
          <svg class="LanguageMenu-chevron" viewBox="0 0 12 8" aria-hidden="true">
            <path d="M1 1 L6 6 L11 1" />
          </svg>
        </summary>
        <div class="LanguageMenu-list">
          {props.links.map((l) => (
            <a
              class="LanguageMenu-link"
              href={l.href}
              hreflang={l.lang}
              lang={l.lang}
              {...(l.current ? { "aria-current": "true" } : {})}
            >
              {l.name}
            </a>
          ))}
        </div>
      </details>
    </div>
  );
}
