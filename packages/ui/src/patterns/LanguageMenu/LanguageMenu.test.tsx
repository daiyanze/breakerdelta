/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import { rawBody as body } from "../../testing/body.tsx";
import menuStates from "./LanguageMenu.states.tsx";
import { LanguageMenu } from "./LanguageMenu.tsx";

describe("language menu", () => {
  test("a disclosure of links, one per language, the current one marked", () => {
    const zh = menuStates.states.zh;
    if (zh === undefined) throw new Error("the zh state");
    const html = body(<LanguageMenu {...zh} />);
    expect(html).toStartWith(
      '<div class="LanguageMenu"><details class="LanguageMenu-details" data-menu>',
    );
    expect(html).toContain('<summary class="LanguageMenu-button" aria-label="语言：中文">');
    expect(html).toContain('<span class="LanguageMenu-current">中文</span>');
    expect(html).toContain(
      '<a class="LanguageMenu-link" href="/" hreflang="en" lang="en">English</a>',
    );
    expect(html).toContain(
      '<a class="LanguageMenu-link" href="/zh/" hreflang="zh" lang="zh" aria-current="true">中文</a>',
    );
    expect(html.match(/aria-current/g)?.length).toBe(1);
    expect(html).not.toContain("<script");
    expect(html).not.toContain("style=");
  });

  test("names and labels are text", () => {
    const html = body(
      <LanguageMenu
        label={'"><b>'}
        links={[{ href: "/?a=1&b=2", lang: "en", name: "<i>", current: true }]}
      />,
    );
    expect(html).toContain('aria-label="&quot;>&lt;b>"');
    expect(html).toContain('href="/?a=1&amp;b=2"');
    expect(html).toContain(">&lt;i></span>");
  });

  test("closed unless told to start open", () => {
    const { default: closed, open } = menuStates.states;
    if (closed === undefined || open === undefined) throw new Error("the default and open states");
    expect(body(<LanguageMenu {...closed} />)).toContain(
      '<details class="LanguageMenu-details" data-menu>',
    );
    expect(body(<LanguageMenu {...open} />)).toContain(
      '<details class="LanguageMenu-details" data-menu open>',
    );
  });

  test("its states: default, open, long, zh, ja", () => {
    expect(Object.keys(menuStates.states)).toEqual(["default", "open", "long", "zh", "ja"]);
  });
});
