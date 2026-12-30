/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import { Document, renderDocument } from "../../runtime/index.ts";
import deskSignInStates from "./DeskSignIn.states.tsx";
import { DeskSignIn, type DeskSignInProps } from "./DeskSignIn.tsx";

function body(props: DeskSignInProps): string {
  const html = renderDocument(
    <Document lang="en" title="T">
      <DeskSignIn {...props} />
    </Document>,
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

const state = (name: string) => {
  const props = deskSignInStates.states[name];
  if (props === undefined) throw new Error(`no state ${name}`);
  return props;
};

describe("the desk's sign-in page (issue 152)", () => {
  test("the cat on the left, then the heading, the intro, the form and the note", () => {
    const html = body(state("default"));
    expect(html).toStartWith(
      '<div class="DeskWelcome"><div class="DeskWelcome-art"><svg class="Mascot"',
    );
    expect(html).toContain('data-mascot="delta" data-pose="sitting" aria-hidden="true">');
    const order = [
      '<h1 class="DeskWelcome-title">Open the desk</h1>',
      "<p>The desk is where",
      '<form class="form" method="post" action="/admin/sign-in">',
      '<input autocomplete="current-password" required id="desk-password" name="password" type="password">',
      '<button type="submit" class="btn" data-kind="main">Open the desk</button></div></form>',
      '<p class="form-hint">Forgot it?',
    ].map((part) => html.indexOf(part));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).not.toContain('role="alert"');
  });

  test("a wrong try: the field marked invalid, the failure under it, read out at once", () => {
    const html = body(state("wrong"));
    expect(html).toContain(
      'required aria-invalid="true" id="desk-password" name="password" type="password">',
    );
    expect(html).toContain('<div class="alert" data-tone="bad" role="alert">');
    expect(html).toContain(
      "That password is not right. 4 attempts left before a 15 minute pause.</div>",
    );
  });

  test("paused: no field, the failure, and the button shown disabled", () => {
    const html = body(state("paused"));
    expect(html).not.toContain("<input");
    expect(html).toContain("Too many attempts. Try again at 14:32.</div>");
    expect(html).toContain('data-kind="main" disabled>Open the desk</button>');
  });

  test("without a password: the identity, the name strong, and a link to the desk", () => {
    const html = body(state("access"));
    expect(html).toContain(
      '<p>Signed in through Cloudflare Access as <strong>editor@example.com</strong>.</p><div class="form-foot"><a class="btn" data-kind="main" href="/admin">Go to the desk</a>',
    );
    expect(html).not.toContain("<form");
    expect(html).not.toContain("<input");
  });

  test("a refusal: one sentence, or the failure and whom to ask, and no way in", () => {
    const other = body(state("local-other"));
    expect(other).toContain(
      '<h1 class="DeskWelcome-title">Open the desk</h1><p>The desk only opens on the computer it runs on.</p></div></div>',
    );
    const unlisted = body(state("unlisted"));
    expect(unlisted).toContain(
      "<strong>editor@example.com</strong> is not on the list of people who can open the desk.</div>",
    );
    for (const html of [other, unlisted]) {
      for (const part of ["<form", "<input", 'class="btn"']) expect(html).not.toContain(part);
    }
  });

  test("text is text, and no script, island or style attribute", () => {
    const html = body({ title: "<b>", message: ["<i>", "<u>", "&"] });
    expect(html).toContain('<h1 class="DeskWelcome-title">&lt;b></h1>');
    expect(html).toContain("&lt;i><strong>&lt;u></strong>&amp;");
    for (const props of Object.values(deskSignInStates.states)) {
      const all = body(props);
      for (const tag of ["<script", "<bd-island", "style="]) expect(all).not.toContain(tag);
    }
  });

  test("its states: every state board 45 draws, long, zh, ja", () => {
    expect(Object.keys(deskSignInStates.states)).toEqual([
      "default",
      "wrong",
      "paused",
      "local",
      "local-other",
      "access",
      "proxy",
      "unlisted",
      "long",
      "zh",
      "ja",
    ]);
  });
});
