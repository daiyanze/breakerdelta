/** @jsxImportSource dicranum */
import { island } from "../../runtime/island.ts";
import { THEME_KEY } from "../../runtime/theme.ts";
import type { Theme } from "../../tokens/index.ts";

export interface ThemeSwitchProps {
  toDark: string;
  toLight: string;
}

export function shownTheme(root: { dataset: DOMStringMap }, systemDark: boolean): Theme {
  const set = root.dataset.theme;
  if (set === "light" || set === "dark") return set;
  return systemDark ? "dark" : "light";
}

export function flipTheme(
  root: { dataset: DOMStringMap },
  systemDark: boolean,
  storage: () => Pick<Storage, "setItem">,
): Theme {
  const next: Theme = shownTheme(root, systemDark) === "dark" ? "light" : "dark";
  root.dataset.theme = next;
  try {
    storage().setItem(THEME_KEY, next);
  } catch {}
  return next;
}

function ThemeSwitch(props: ThemeSwitchProps) {
  const flip = () => {
    flipTheme(
      document.documentElement,
      matchMedia("(prefers-color-scheme: dark)").matches,
      () => localStorage,
    );
  };
  return (
    <button type="button" class="ThemeSwitch" onClick={flip}>
      <svg class="ThemeSwitch-icon" viewBox="0 0 20 20" aria-hidden="true">
        <circle class="ThemeSwitch-ring" cx="10" cy="10" r="7.5" stroke-width="2" />
        <path class="ThemeSwitch-half" d="M10 2.5 A7.5 7.5 0 0 1 10 17.5 Z" />
      </svg>
      <span class="ThemeSwitch-name ThemeSwitch-to-dark">{props.toDark}</span>
      <span class="ThemeSwitch-name ThemeSwitch-to-light">{props.toLight}</span>
    </button>
  );
}

export default island("ThemeSwitch", ThemeSwitch);
