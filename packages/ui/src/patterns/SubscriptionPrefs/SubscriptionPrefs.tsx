/** @jsxImportSource dicranum */
/**
 * The subscription preferences page's content (#149, boards 39 and 40):
 * where a subscriber changes how often the editions come. A link in an
 * email ("Switch to weekly", "Switch to daily") or the confirmation page's
 * button has already made the change when the page shows, so it opens with
 * a yellow notice that says what changed and when the next email arrives,
 * with a button to undo it. Under it the page's title, a band with Breaker
 * standing in the rail and, beside him, a heading, who the page is for, one
 * form with the three editions (every morning, every Monday, not at all) as
 * native radio options, the emails' language and a save button, and a line
 * on why there is no password.
 *
 * Nothing here runs a script or knows what the forms do: the undo form and
 * the save form post to the addresses the page passes, with the hidden
 * fields it passes (the link's token), to the subscription backend (#81),
 * which serves the route, reads the token and makes the change. The save
 * form posts `edition` (one of the options' values) and `language`; when
 * `chosen` is a list (ADR 0040: a reader picks any reports), the options
 * are checkboxes named `reports`, and the form also posts `reports-form`
 * so that a post with none ticked can be told from an older page's.
 * With `alerts` (ADR 0041) the form also has the wave alerts: one checkbox
 * per category (`follow-category`), the followed waves still ticked
 * (`follow-topic`, each a link to its page), and `follows-form`.
 * Styles: `SubscriptionPrefs.css`.
 */
import { Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { Mascot, type MascotProps } from "../Mascot/Mascot.tsx";

/** A form's address and its hidden fields, name to value (the link's token). */
export interface SubscriptionPrefsForm {
  action: string;
  fields?: Readonly<Record<string, string>>;
}

/** One of the three editions. */
export interface SubscriptionPrefsOption {
  /** What the form posts as `edition` (`daily`, `weekly` or `none`), or as `reports` when several may be picked. */
  value: string;
  /** Its name, in bold: "Every Monday". */
  title: string;
  /** What it brings, under the name: "Weekly at 08:00: …". */
  text: string;
  /** On a drawn newspaper (`editions.stamp`): the report's short name and how often it comes. */
  paper?: { name: string; when: string };
}

export interface SubscriptionPrefsProps {
  /** Unique on the page: the heading's id is `subscription-prefs-<id>`, the list's `…-<id>-language`. */
  id: string;
  /** The page's one `h1`: "Your editions." */
  title: string;
  /** The yellow notice: what just changed and when the next email arrives, and the undo button. */
  notice: { text: string; undo: SubscriptionPrefsForm & { text: string } };
  /** The band's heading: "How often Breaker the gull visits". */
  heading: string;
  /** Who the page is for, under the heading: "For reader@example.com. …". */
  note: string;
  /** Where the save form posts, and its hidden fields. */
  form: SubscriptionPrefsForm;
  /**
   * The editions under their group's name ("Edition"), and the value chosen
   * now: one value (radios), or the values ticked now (checkboxes, ADR 0040).
   * `hint`, under the checkboxes: what ticking none does.
   */
  editions: {
    legend: string;
    options: readonly SubscriptionPrefsOption[];
    chosen: string | readonly string[];
    hint?: string;
    /**
     * With checkboxes: draw each report as a small newspaper with this
     * character as its postmark when ticked (owner's prototype,
     * 2026-12-28), and list what each brings under the row.
     */
    stamp?: string;
  };
  /**
   * The wave alerts (ADR 0041): the categories to tick, and the waves
   * followed now, each ticked; unticking one unfollows it on save. Left
   * out: the page has no alerts part.
   */
  alerts?: {
    legend: string;
    hint: string;
    categories: readonly { value: string; title: string }[];
    chosen: readonly string[];
    /** The followed waves' heading, and each wave (`value` is what the form posts). */
    topicsLegend: string;
    topics: readonly { value: string; title: string; href: string }[];
    /** Said in place of the list when no wave is followed. */
    noTopics: string;
  };
  /** The emails' language: its label, each language (`value` is what the form posts, `lang` its BCP 47 tag), and the one chosen. */
  language: {
    label: string;
    options: readonly { value: string; text: string; lang: string }[];
    chosen: string;
  };
  /** The save button's text: "Save my choice". */
  save: string;
  /** The line under the form: why there is no password. */
  footnote: string;
  /** The rail's drawing: Breaker standing; leave its `label` out when the heading names him. */
  mascot: MascotProps;
}

export function SubscriptionPrefs(props: SubscriptionPrefsProps): JSX.Element {
  const headingId = `subscription-prefs-${props.id}`;
  const languageId = `${headingId}-language`;
  const { undo } = props.notice;
  const { chosen } = props.editions;
  const several = typeof chosen !== "string";
  const papers = several ? props.editions.stamp : undefined;
  return (
    <div class="SubscriptionPrefs">
      <h1 class="SubscriptionPrefs-title">{props.title}</h1>
      <section class="SubscriptionPrefs-band" aria-labelledby={headingId}>
        <div class="SubscriptionPrefs-art">
          <Mascot {...props.mascot} />
        </div>
        <div class="SubscriptionPrefs-body">
          <div class="SubscriptionPrefs-notice" role="status">
            <p class="SubscriptionPrefs-change">{props.notice.text}</p>
            <form class="SubscriptionPrefs-undo" method="post" action={undo.action}>
              {hidden(undo.fields)}
              <button type="submit" class="SubscriptionPrefs-undo-button">
                {undo.text}
              </button>
            </form>
          </div>
          <h2 class="SubscriptionPrefs-heading" id={headingId}>
            {props.heading}
          </h2>
          <p class="SubscriptionPrefs-note">{props.note}</p>
          <form class="SubscriptionPrefs-form" method="post" action={props.form.action}>
            {hidden(props.form.fields)}
            {several ? <input type="hidden" name="reports-form" value="1" /> : null}
            <fieldset class="SubscriptionPrefs-editions">
              <legend class="SubscriptionPrefs-legend">{props.editions.legend}</legend>
              {papers === undefined ? null : (
                <>
                  <div class="SubscriptionPrefs-papers">
                    {props.editions.options.map((o) => (
                      <label class="SubscriptionPrefs-paper" data-stamp={papers}>
                        <input
                          type="checkbox"
                          name="reports"
                          value={o.value}
                          checked={chosen.includes(o.value)}
                        />
                        <span>{o.paper?.name ?? o.title}</span>
                        {o.paper === undefined ? null : (
                          <span class="SubscriptionPrefs-when">{o.paper.when}</span>
                        )}
                      </label>
                    ))}
                  </div>
                  <dl class="SubscriptionPrefs-about">
                    {props.editions.options.map((o) => (
                      <>
                        <dt>{o.title}</dt>
                        <dd>{o.text}</dd>
                      </>
                    ))}
                  </dl>
                </>
              )}
              {(papers === undefined ? props.editions.options : []).map((o) => (
                <label class="SubscriptionPrefs-option">
                  <input
                    type={several ? "checkbox" : "radio"}
                    name={several ? "reports" : "edition"}
                    value={o.value}
                    checked={several ? chosen.includes(o.value) : o.value === chosen}
                  />
                  <span class="SubscriptionPrefs-option-text">
                    <strong class="SubscriptionPrefs-option-title">{o.title}</strong>
                    <span class="SubscriptionPrefs-option-about">{o.text}</span>
                  </span>
                </label>
              ))}
              {props.editions.hint === undefined ? null : (
                <p class="SubscriptionPrefs-hint">{props.editions.hint}</p>
              )}
            </fieldset>
            {props.alerts === undefined ? null : <Alerts alerts={props.alerts} />}
            <label class="SubscriptionPrefs-label" for={languageId}>
              {props.language.label}
            </label>
            <span class="SubscriptionPrefs-language fld">
              <select id={languageId} name="language">
                {props.language.options.map((o) => (
                  <option
                    value={o.value}
                    lang={o.lang}
                    selected={o.value === props.language.chosen}
                  >
                    {o.text}
                  </option>
                ))}
              </select>
            </span>
            <Button type="submit" kind="main">
              {props.save}
            </Button>
          </form>
          <p class="SubscriptionPrefs-footnote">{props.footnote}</p>
        </div>
      </section>
    </div>
  );
}

function Alerts({
  alerts,
}: {
  alerts: NonNullable<SubscriptionPrefsProps["alerts"]>;
}): JSX.Element {
  return (
    <fieldset class="SubscriptionPrefs-alerts">
      <legend class="SubscriptionPrefs-legend">{alerts.legend}</legend>
      <input type="hidden" name="follows-form" value="1" />
      <p class="SubscriptionPrefs-hint">{alerts.hint}</p>
      <div class="SubscriptionPrefs-categories">
        {alerts.categories.map((c) => (
          <label class="SubscriptionPrefs-category">
            <input
              type="checkbox"
              name="follow-category"
              value={c.value}
              checked={alerts.chosen.includes(c.value)}
            />
            <span>{c.title}</span>
          </label>
        ))}
      </div>
      <p class="SubscriptionPrefs-subhead">{alerts.topicsLegend}</p>
      {alerts.topics.length === 0 ? (
        <p class="SubscriptionPrefs-hint">{alerts.noTopics}</p>
      ) : (
        <ul class="SubscriptionPrefs-topics">
          {alerts.topics.map((w) => (
            <li class="SubscriptionPrefs-topic">
              <input
                type="checkbox"
                name="follow-topic"
                value={w.value}
                checked
                aria-label={w.title}
              />
              <a href={w.href}>{w.title}</a>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

function hidden(fields: Readonly<Record<string, string>> | undefined) {
  return Object.entries(fields ?? {}).map(([name, value]) => (
    <input type="hidden" name={name} value={value} />
  ));
}
