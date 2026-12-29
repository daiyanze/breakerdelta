/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { Mascot, type MascotProps } from "../Mascot/Mascot.tsx";

export interface SubscriptionPrefsForm {
  action: string;
  fields?: Readonly<Record<string, string>>;
}

export interface SubscriptionPrefsOption {
  value: string;
  title: string;
  text: string;
  paper?: { name: string; when: string };
}

export interface SubscriptionPrefsProps {
  id: string;
  title: string;
  notice: { text: string; undo: SubscriptionPrefsForm & { text: string } };
  heading: string;
  note: string;
  form: SubscriptionPrefsForm;
  editions: {
    legend: string;
    options: readonly SubscriptionPrefsOption[];
    chosen: string | readonly string[];
    hint?: string;
    stamp?: string;
  };
  alerts?: {
    legend: string;
    hint: string;
    categories: readonly { value: string; title: string }[];
    chosen: readonly string[];
    topicsLegend: string;
    topics: readonly { value: string; title: string; href: string }[];
    noTopics: string;
  };
  language: {
    label: string;
    options: readonly { value: string; text: string; lang: string }[];
    chosen: string;
  };
  save: string;
  footnote: string;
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
