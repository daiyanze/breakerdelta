/** @jsxImportSource dicranum */
import { describe, expect, test } from "bun:test";
import { Document, renderDocument } from "../../runtime/index.ts";
import { unmarked } from "../../testing/html.ts";
import prefsStates from "./SubscriptionPrefs.states.tsx";
import { SubscriptionPrefs, type SubscriptionPrefsProps } from "./SubscriptionPrefs.tsx";

function body(props: SubscriptionPrefsProps): string {
  const html = unmarked(
    renderDocument(
      <Document lang="en" title="T">
        <SubscriptionPrefs {...props} />
      </Document>,
    ),
  );
  return html.slice(html.indexOf("<body>") + 6, html.indexOf("</body>"));
}

const WEEKLY = prefsStates.states.default as SubscriptionPrefsProps;

describe("the subscription preferences page's content", () => {
  test("the title, then a band named by its heading with Breaker standing in the rail", () => {
    const html = body(WEEKLY);
    expect(html).toStartWith(
      '<div class="SubscriptionPrefs"><h1 class="SubscriptionPrefs-title">Your editions.</h1><section class="SubscriptionPrefs-band" aria-labelledby="subscription-prefs-weekly"><div class="SubscriptionPrefs-art"><svg class="Mascot"',
    );
    // The heading names Breaker, so the drawing is not read out twice.
    expect(html).toContain('data-mascot="breaker" data-pose="standing" aria-hidden="true">');
    expect(html).toContain(
      '<h2 class="SubscriptionPrefs-heading" id="subscription-prefs-weekly">How often Breaker the gull visits</h2>',
    );
  });

  test("the notice comes first in the column: what changed, and an undo form with the token", () => {
    const html = body(WEEKLY);
    expect(html).toContain(
      '<div class="SubscriptionPrefs-body"><div class="SubscriptionPrefs-notice" role="status"><p class="SubscriptionPrefs-change">You now get the weekly edition. The next one arrives on Monday at 08:00.</p><form class="SubscriptionPrefs-undo" method="post" action="/subscription/undo"><input type="hidden" name="token" value="sample-token"><button type="submit" class="SubscriptionPrefs-undo-button">Undo</button></form></div><h2',
    );
  });

  test("one form: three native radios named edition, one chosen, the language list, a solid save button", () => {
    const html = body(WEEKLY);
    const form = html.slice(
      html.indexOf('<form class="SubscriptionPrefs-form"'),
      html.lastIndexOf("</form>"),
    );
    expect(form).toStartWith(
      '<form class="SubscriptionPrefs-form" method="post" action="/subscription"><input type="hidden" name="token" value="sample-token"><fieldset class="SubscriptionPrefs-editions"><legend class="SubscriptionPrefs-legend">Edition</legend>',
    );
    expect(form.match(/<input type="radio" name="edition"/g)).toHaveLength(3);
    expect(form).toContain('type="radio" name="edition" value="daily">');
    expect(form).toContain('type="radio" name="edition" value="weekly" checked>');
    expect(form).toContain('type="radio" name="edition" value="none">');
    expect(form).toContain(
      '<label class="SubscriptionPrefs-label" for="subscription-prefs-weekly-language">Language of the emails</label><span class="SubscriptionPrefs-language fld"><select id="subscription-prefs-weekly-language" name="language"><option value="en" lang="en" selected>English</option><option value="zh" lang="zh">中文</option><option value="ja" lang="ja">日本語</option></select></span>',
    );
    expect(form).toContain(
      '<button type="submit" class="btn" data-kind="main">Save my choice</button>',
    );
    expect(html).not.toContain("<bd-island");
    expect(html).not.toContain("<script");
  });

  test("the daily state chooses every morning and says so", () => {
    const html = body(prefsStates.states.daily as SubscriptionPrefsProps);
    expect(html).toContain('value="daily" checked>');
    expect(html).not.toContain('value="weekly" checked');
    expect(html).toContain("You now get the morning edition, every day.");
  });

  test("text is text", () => {
    const html = body({
      ...WEEKLY,
      note: "<b>&",
      form: { action: "/a", fields: { token: '"><i>' } },
    });
    expect(html).toContain('<p class="SubscriptionPrefs-note">&lt;b>&amp;</p>');
    expect(html).toContain('value="&quot;>&lt;i>"');
  });

  test("every state renders, with one edition chosen, or each report ticked (ADR 0040)", () => {
    for (const props of Object.values(prefsStates.states)) {
      const html = body(props);
      expect(html).toStartWith('<div class="SubscriptionPrefs">');
      const { chosen } = props.editions;
      // Ticked: the chosen editions, and with alerts (ADR 0041) the chosen categories and every followed wave.
      const alerts = props.alerts ? props.alerts.chosen.length + props.alerts.topics.length : 0;
      expect(html.match(/ checked[ >]/g)).toHaveLength(
        (typeof chosen === "string" ? 1 : chosen.length) + alerts,
      );
    }
  });

  test("the alerts post follow-category and follow-topic with follows-form (ADR 0041)", () => {
    const props = prefsStates.states.alerts;
    const part = props?.alerts;
    if (props === undefined || part === undefined) throw new Error("no alerts state");
    const html = body(props);
    expect(html).toContain('<input type="hidden" name="follows-form" value="1">');
    expect(html.match(/name="follow-category"/g)).toHaveLength(8);
    expect(html.match(/name="follow-topic"/g)).toHaveLength(2);
    expect(html).toContain('href="/topic/example-one"');
    expect(body({ ...props, alerts: { ...part, topics: [] } })).toContain(
      "You follow no wave yet.",
    );
  });

  test("with a stamp, each report is a drawn newspaper that is its checkbox, and what it brings is listed under the row (owner's prototype, 2026-12-28)", () => {
    const props = prefsStates.states.papers as SubscriptionPrefsProps;
    const html = body(props);
    expect(html.match(/<label class="SubscriptionPrefs-paper" data-stamp="✓">/g)).toHaveLength(3);
    expect(html).toContain('<input type="checkbox" name="reports" value="daily" checked>');
    expect(html).toContain('<input type="checkbox" name="reports" value="monthly">');
    expect(html).toContain('<span class="SubscriptionPrefs-when">Mondays</span>');
    expect(html).toContain(
      "<dt>Weekly</dt><dd>Every Monday at 08:00: the seven tallest waves.</dd>",
    );
    // One checkbox per report: the rows of boxes are not drawn as well.
    expect(html.match(/name="reports"/g)).toHaveLength(3);
    expect(html).not.toContain('class="SubscriptionPrefs-option"');
    expect(html).toContain('<input type="hidden" name="reports-form" value="1">');
  });
});
