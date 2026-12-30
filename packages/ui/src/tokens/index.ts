import { CJK_LANGUAGES, cjkFamilies } from "./fonts.ts";
import { NEWSPRINT, VARS } from "./supplement.ts";
import {
  COLORS,
  type ColorToken,
  FAMILIES,
  RADII,
  type RadiusToken,
  RULES,
  type RuleToken,
  SHADOWS,
  SPACING,
  type SpaceToken,
  TYPE_STYLES,
  type TypeStyle,
} from "./tokens.gen.ts";

export {
  CJK_FONT_FILES,
  CJK_LANGUAGES,
  type CjkFontFile,
  type CjkLanguage,
  cjkFamilies,
  cjkFontFaceCss,
  FONT_FILES,
  type FontFile,
  fontFaceCss,
  HTML_LANG,
  isCjk,
  preloadedFonts,
} from "./fonts.ts";
export {
  CJK,
  FOOTER_SCENE,
  NEWSPRINT,
  SEARCH_ECHOES_FIRST,
  SHARE_CARD,
  SITE_CARD,
  THREE_COLUMNS_FROM,
  TWO_COLUMNS_FROM,
  VARS,
} from "./supplement.ts";
export type {
  ColorToken,
  FontFamily,
  RadiusToken,
  RuleToken,
  ShadowToken,
  SpaceToken,
  TypeStyle,
} from "./tokens.gen.ts";

export type Theme = "light" | "dark";

export function colorOf(name: ColorToken, theme: Theme): string {
  return COLORS[name][theme];
}

export function size(name: SpaceToken | RadiusToken | RuleToken): string {
  const all: Readonly<Record<string, string>> = { ...SPACING, ...RADII, ...RULES };
  return all[name] as string;
}

export interface TypeValues {
  family: string;
  size: string;
  lineHeight: number;
  weight: number;
  style: string;
  tracking: string;
}

export function typeStyle(name: TypeStyle): TypeValues {
  const s = TYPE_STYLES[name];
  return {
    family: FAMILIES[s.family],
    size: s.fontSize,
    lineHeight: s.lineHeight,
    weight: s.fontWeight,
    style: s.fontStyle ?? "normal",
    tracking: s.letterSpacing ?? "normal",
  };
}

const decl = (name: string, value: string | number) => `--${name}:${value};`;

function colorVars(): string {
  return Object.entries(COLORS)
    .map(([name, v]) =>
      decl(name, v.light === v.dark ? v.light : `light-dark(${v.light},${v.dark})`),
    )
    .join("");
}

function shadowVars(theme: Theme): string {
  return Object.entries(SHADOWS)
    .map(([name, v]) => decl(name, v[theme]))
    .join("");
}

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function staticVars(): string {
  const out: string[] = [];
  for (const [name, stack] of Object.entries(FAMILIES)) out.push(decl(`font-${name}`, stack));
  for (const [name, s] of Object.entries(TYPE_STYLES)) {
    out.push(
      decl(`type-${name}-size`, s.fontSize),
      decl(`type-${name}-line`, s.lineHeight),
      decl(`type-${name}-weight`, s.fontWeight),
      decl(`type-${name}-style`, s.fontStyle ?? "normal"),
      decl(`type-${name}-tracking`, s.letterSpacing ?? "normal"),
    );
  }
  for (const group of [SPACING, RADII, RULES]) {
    for (const [name, value] of Object.entries(group)) out.push(decl(name, value));
  }
  for (const [prefix, group] of Object.entries(VARS)) {
    for (const [name, v] of Object.entries(group)) out.push(decl(`${prefix}-${kebab(name)}`, v));
  }
  return out.join("");
}

export function tokensCss(): string {
  return [
    `:root{${staticVars()}color-scheme:light dark;${colorVars()}${shadowVars("light")}}`,
    `:root[data-theme="light"]{color-scheme:light}`,
    `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){${shadowVars("dark")}}}`,
    `:root[data-theme="dark"]{color-scheme:dark;${shadowVars("dark")}}`,
    ...CJK_LANGUAGES.map((lang) => {
      const f = cjkFamilies(lang);
      return `:root:lang(${lang}){${decl("font-display", f.display)}${decl("font-body", f.body)}}`;
    }),
  ].join("\n");
}

export function newsprintCss(): string {
  const colors = Object.entries(NEWSPRINT)
    .map(([name, v]) => decl(name, `light-dark(${v.light},${v.dark})`))
    .join("");
  return [
    `:root[data-sheet]{${colors}${decl("font-ui", FAMILIES.body)}--font-body:var(--font-display);font-family:var(--font-display);}`,
    ...CJK_LANGUAGES.map(
      (lang) => `:root[data-sheet]:lang(${lang}){${decl("font-ui", cjkFamilies(lang).body)}}`,
    ),
  ].join("\n");
}

export function typeClassesCss(): string {
  return Object.entries(TYPE_STYLES)
    .map(
      ([name, s]) =>
        `.type-${name}{font-family:var(--font-${s.family});font-size:var(--type-${name}-size);` +
        `line-height:var(--type-${name}-line);font-weight:var(--type-${name}-weight);` +
        `font-style:var(--type-${name}-style);letter-spacing:var(--type-${name}-tracking)}`,
    )
    .join("\n");
}
