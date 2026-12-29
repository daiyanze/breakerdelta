import { describe, expect, test } from "bun:test";
import tokens from "../../../../design/system/tokens.json" with { type: "json" };
import {
  ABOUT,
  BEAT_CARD,
  CJK,
  CJK_LANGUAGES,
  CONSENT_BAR,
  CONTROL,
  colorOf,
  DATA_DESK,
  DESK,
  DESK_MAIL,
  DESK_SETUP,
  DESK_SIGN_IN,
  DOCS_PAGE,
  EMPTY_STATE,
  FOCUS,
  FONT_FILES,
  FOOTER,
  FOOTER_SCENE,
  FRONT_BLOCKS,
  FRONT_SHEET,
  fontFaceCss,
  HEADLINE,
  ICON,
  ILLUSTRATION,
  ISSUE_CALENDAR,
  LANDING_FRONT,
  LANDING_NAMEPLATE,
  LANDING_NOT_FOUND,
  MAIL_ANSWER,
  MASCOT_COLORS,
  MASCOT_WIDTH,
  MASTHEAD,
  MOSAIC,
  NEWSPRINT,
  newsprintCss,
  PAGE_HERO,
  PHONE,
  REPORT_ISSUE,
  RIPPLE,
  SEARCH,
  SHARE_CARD,
  SITE_CARD,
  SOURCE_TILE,
  SOURCES,
  STAMP,
  STORY_SHEET,
  SUBSCRIBE,
  SUBSCRIPTION_PREFS,
  SUMMARY,
  size,
  TEXT_PAGE,
  TOPIC,
  tokensCss,
  typeClassesCss,
  typeStyle,
} from "./index.ts";

// Checked against `tokens.json` itself, not against the generated file.
const [
  root = "",
  forcedLight = "",
  systemDark = "",
  forcedDark = "",
  zhPage = "",
  hantPage = "",
  jaPage = "",
] = tokensCss().split("\n");

// How `uiCss()` holds these, read as rules: `../styles/styles.test.ts`.
describe("design tokens as CSS", () => {
  test("seven blocks: the root, light by choice, dark from the system, dark by choice, the zh, zh-Hant and ja pages", () => {
    expect(tokensCss().split("\n")).toHaveLength(7);
  });

  test("a Chinese or Japanese page puts Noto Serif and the system's sans second in its stacks (issues 147, 376)", () => {
    expect(zhPage).toBe(
      ':root:lang(zh){--font-display:"Fraunces", "Noto Serif SC", Georgia, serif;' +
        '--font-body:"Instrument Sans", "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Source Han Sans SC", "Microsoft YaHei", system-ui, sans-serif;}',
    );
    // After Simplified's rule, which `:lang(zh)` also matches on a Traditional page (ADR 0032).
    expect(hantPage).toBe(
      ':root:lang(zh-Hant){--font-display:"Fraunces", "Noto Serif TC", Georgia, serif;' +
        '--font-body:"Instrument Sans", "PingFang TC", "Noto Sans CJK TC", "Source Han Sans TC", "Microsoft JhengHei", system-ui, sans-serif;}',
    );
    expect(jaPage).toBe(
      ':root:lang(ja){--font-display:"Fraunces", "Noto Serif JP", Georgia, serif;' +
        '--font-body:"Instrument Sans", "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", "Source Han Sans JP", "Yu Gothic", Meiryo, system-ui, sans-serif;}',
    );
    // Numbers and Latin letters stay in Fraunces and Instrument Sans: they come first.
    expect(root).toContain('--font-display:"Fraunces", Georgia, serif;');
    expect(root).not.toContain("Noto");
  });

  test("every colour is one variable for both themes, each shadow one per theme block", () => {
    for (const t of tokens.color.tokens) {
      const both = t.value.light === t.value.dark;
      const value = both ? t.value.light : `light-dark(${t.value.light},${t.value.dark})`;
      expect(root).toContain(`--${t.name}:${value};`);
      for (const block of [forcedLight, systemDark, forcedDark]) {
        expect(block).not.toContain(`--${t.name}:`);
      }
    }
    for (const t of tokens.shadow.tokens) {
      expect(root).toContain(`--${t.name}:${t.value.light};`);
      expect(systemDark).toContain(`--${t.name}:${t.value.dark};`);
      expect(forcedDark).toContain(`--${t.name}:${t.value.dark};`);
    }
  });

  test("the system picks the theme unless the page picks light or dark", () => {
    expect(root).toContain("color-scheme:light dark;");
    expect(forcedLight).toBe(':root[data-theme="light"]{color-scheme:light}');
    expect(systemDark).toStartWith(
      '@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){--shadow-',
    );
    expect(forcedDark).toStartWith(':root[data-theme="dark"]{color-scheme:dark;');
  });

  test("sun is the same in both themes", () => {
    const sun = tokens.color.tokens.find((t) => t.name === "sun");
    expect(sun?.value.light).toBe(sun?.value.dark as string);
  });

  test("spacing, radius, line widths and type are variables", () => {
    for (const t of [...tokens.spacing.tokens, ...tokens.radius.tokens, ...tokens.rule.tokens]) {
      expect(root).toContain(`--${t.name}:${t.value};`);
    }
    expect(root).toContain(`--font-display:${tokens.type.families.display};`);
    expect(root).toContain(`--font-body:${tokens.type.families.body};`);
    expect(root).toContain("--type-section-style:italic;");
    expect(root).toContain("--type-masthead-tracking:-0.045em;");
  });

  test("one .type class per type style, in the design's order", () => {
    const names = tokens.type.groups.flatMap((g) => g.styles.map((s) => s.name));
    const classes = [...typeClassesCss().matchAll(/^\.type-([\w-]+)\{/gm)].map((m) => m[1]);
    expect(classes).toEqual(names);
    expect(typeClassesCss()).toContain(".type-label{font-family:var(--font-body);");
  });

  test("the smallest type size is 13px", () => {
    const sizes = tokens.type.groups.flatMap((g) =>
      g.styles.map((s) => Number.parseFloat(s.fontSize)),
    );
    expect(Math.min(...sizes)).toBe(13);
  });
});

describe("token values", () => {
  test("colorOf, size and typeStyle return the design's values", () => {
    for (const t of tokens.color.tokens) {
      const name = t.name as Parameters<typeof colorOf>[0];
      expect(colorOf(name, "light")).toBe(t.value.light);
      expect(colorOf(name, "dark")).toBe(t.value.dark);
    }
    for (const t of [...tokens.spacing.tokens, ...tokens.radius.tokens, ...tokens.rule.tokens]) {
      expect(size(t.name as Parameters<typeof size>[0])).toBe(t.value);
    }
    expect(typeStyle("section")).toEqual({
      family: tokens.type.families.display,
      size: "38px",
      lineHeight: 1.08,
      weight: 400,
      style: "italic",
      tracking: "-0.02em",
    });
    expect(typeStyle("body").style).toBe("normal");
    expect(typeStyle("body").tracking).toBe("normal");
  });

  test("font faces point at the base given, one per file", () => {
    const css = fontFaceCss("/f");
    expect(css.match(/@font-face/g)?.length).toBe(FONT_FILES.length);
    for (const f of FONT_FILES) expect(css).toContain(`src:url(/f/${f.file}) format("woff2")`);
  });
});

/** Each group of `supplement.ts` and the prefix its values take as CSS variables. */
const GROUPS: Record<string, Readonly<Record<string, string | number>>> = {
  about: ABOUT,
  "beat-card": BEAT_CARD,
  cjk: CJK,
  "consent-bar": CONSENT_BAR,
  control: CONTROL,
  "data-desk": DATA_DESK,
  desk: DESK,
  "desk-mail": DESK_MAIL,
  "desk-setup": DESK_SETUP,
  "desk-sign-in": DESK_SIGN_IN,
  "docs-page": DOCS_PAGE,
  "empty-state": EMPTY_STATE,
  focus: FOCUS,
  footer: FOOTER,
  "footer-scene": FOOTER_SCENE,
  "front-blocks": FRONT_BLOCKS,
  "front-sheet": FRONT_SHEET,
  headline: HEADLINE,
  icon: ICON,
  illustration: ILLUSTRATION,
  "issue-calendar": ISSUE_CALENDAR,
  "landing-front": LANDING_FRONT,
  "landing-nameplate": LANDING_NAMEPLATE,
  "landing-not-found": LANDING_NOT_FOUND,
  "mail-answer": MAIL_ANSWER,
  mascot: { ...MASCOT_COLORS, ...MASCOT_WIDTH },
  masthead: MASTHEAD,
  mosaic: MOSAIC,
  "page-hero": PAGE_HERO,
  "report-issue": REPORT_ISSUE,
  search: SEARCH,
  "source-tile": SOURCE_TILE,
  sources: SOURCES,
  stamp: STAMP,
  "story-sheet": STORY_SHEET,
  subscribe: SUBSCRIBE,
  "subscription-prefs": SUBSCRIPTION_PREFS,
  summary: SUMMARY,
  "text-page": TEXT_PAGE,
  topic: TOPIC,
};

describe("supplement: values the design states only in prose", () => {
  test("every group's values are variables for the components' CSS", () => {
    for (const [prefix, values] of Object.entries(GROUPS)) {
      for (const [name, v] of Object.entries(values)) {
        const kebab = name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
        expect(root).toContain(`--${prefix}-${kebab}:${v};`);
      }
    }
    expect(root).toContain(`--phone-gutter:${PHONE.gutter.value};`);
    expect(root).toContain(`--phone-section-size:${PHONE.sectionSize.value};`);
    expect(root).toContain(`--ripple-cycle:${RIPPLE.cycle};`);
  });

  test("the phone values are the ones the token usage states", () => {
    const usage = (name: string) =>
      [...tokens.spacing.tokens, ...tokens.type.groups.flatMap((g) => g.styles)].find(
        (t) => t.name === name,
      )?.usage ?? "";
    for (const v of Object.values(PHONE)) expect(usage(v.token)).toContain(v.value);
  });

  test("the share cards' parts stay apart", () => {
    const { landscape: l, tall: t } = SHARE_CARD;
    expect(l.headlineBottom).toBeLessThan(l.height - l.qrBottom - l.qr);
    expect(l.side + l.textWidth + 24 + l.numberWidth + l.side).toBe(l.width);
    expect(l.countsWidth).toBe(l.numberWidth);
    expect(t.headlineBottom).toBeLessThan(t.numberTop);
    expect(2 * t.side + t.numberWidth + t.countsBeside + t.countsWidth).toBe(t.width);
    expect<number[]>([l.headlineWhole, t.headlineWhole]).toEqual([l.headline / 2, t.headline / 2]);
    const f = SITE_CARD.front;
    expect<number>(f.numberWidth).toBe(f.listLeft - l.side - f.rowGap);
    expect(f.listBottom).toBeLessThan(361);
    expect(f.listTop + 3 * f.headline * f.headlineLine + 2 * f.listGap).toBeLessThan(f.listBottom);
  });
});

describe("a newspaper page's own ink (owner's prototype, 2026-12-28)", () => {
  test("its colours take the place of the tokens' on <html data-sheet>, the serif sets its text, the sans keeps a name", () => {
    const [root, ...cjk] = newsprintCss().split("\n");
    expect(root).toStartWith(
      ":root[data-sheet]{--paper:light-dark(#E2E0DA,#14171C);--ink:light-dark(#191919,#E9E6DD);",
    );
    // Each is a colour token's name: `colorOf` throws on any other.
    for (const name of Object.keys(NEWSPRINT))
      expect(colorOf(name as Parameters<typeof colorOf>[0], "light")).toMatch(/^#/);
    expect(root).toContain(`--font-ui:"Instrument Sans", system-ui, sans-serif;`);
    expect(root).toEndWith("--font-body:var(--font-display);font-family:var(--font-display);}");
    expect(cjk.map((line) => line.slice(0, line.indexOf("{")))).toEqual(
      CJK_LANGUAGES.map((lang) => `:root[data-sheet]:lang(${lang})`),
    );
  });
});
