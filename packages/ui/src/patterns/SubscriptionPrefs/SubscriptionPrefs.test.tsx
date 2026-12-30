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
  test("the title, then a band named by its heading ", () => {
    const html = body(WEEKLY);
    expect(html).toStartWith(
      '<div class="SubscriptionPrefs"><h1 class="SubscriptionPrefs-title">Your editions.</h1><section class="SubscriptionPrefs-band" aria-labelledby="subscription-prefs-weekly"><div class="SubscriptionPrefs-body">',
    );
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

  test("one form: the reports, the language list, a solid save button", () => {
    const html = body(WEEKLY);
    const form = html.slice(
      html.indexOf('<form class="SubscriptionPrefs-form"'),
      html.lastIndexOf("</form>"),
    );
    expect(form).toStartWith(
      '<form class="SubscriptionPrefs-form" method="post" action="/subscription"><input type="hidden" name="token" value="sample-token"><input type="hidden" name="reports-form" value="1"><fieldset class="SubscriptionPrefs-editions"><legend class="SubscriptionPrefs-legend">Reports</legend>',
    );
    expect(form).toContain(
      '<label class="SubscriptionPrefs-label" for="subscription-prefs-weekly-language">Language of the emails</label><span class="SubscriptionPrefs-language fld"><select id="subscription-prefs-weekly-language" name="language"><option value="en" lang="en" selected>English</option><option value="zh" lang="zh">中文</option><option value="ja" lang="ja">日本語</option></select></span>',
    );
    expect(form).toContain(
      '<button type="submit" class="btn" data-kind="main">Save my choice</button>',
    );
    expect(html).not.toContain("<bd-island");
    expect(html).not.toContain("<script");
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
    const props = prefsStates.states.default as SubscriptionPrefsProps;
    const html = body(props);
    expect(html.match(/<label class="SubscriptionPrefs-paper" data-stamp="✓">/g)).toHaveLength(3);
    expect(html).toContain('<input type="checkbox" name="reports" value="daily" checked>');
    expect(html).toContain('<input type="checkbox" name="reports" value="monthly">');
    expect(html).toContain('<span class="SubscriptionPrefs-when">Mondays</span>');
    expect(html).toContain(
      "<dt>Weekly</dt><dd>Every Monday at 08:00: the seven tallest waves.</dd>",
    );
    expect(html.match(/name="reports"/g)).toHaveLength(3);
    expect(html).toContain('<input type="hidden" name="reports-form" value="1">');
  });
});
