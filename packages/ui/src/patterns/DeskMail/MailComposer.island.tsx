/** @jsxImportSource dicranum */
import { computed, effect, onCleanup, onMount, signal } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { island } from "../../runtime/island.ts";

const frameName = (id: string) => `${id}-preview`;

export interface MailComposerTemplate {
  name: string;
  label: string;
  description: string;
  fields: readonly string[];
  required: readonly string[];
}

export interface MailComposerAudience {
  value: "all" | "morning" | "weekly";
  label: string;
  total: number;
  byLang: Readonly<Record<string, number>>;
}

export interface MailDraftValue {
  template: string;
  to: "all" | "morning" | "weekly";
  subject: string;
  versions: Readonly<Record<string, Readonly<Record<string, string>>>>;
}

export interface MailComposerProps {
  id: string;
  action: string;
  testAction: string;
  previewUrl: string;
  text: {
    template: string;
    to: string;
    subject: string;
    languages: string;
    toolbar: string;
    bold: string;
    link: string;
    list: string;
    linkPrompt: string;
    preview: string;
    previewTitle: string;
    send: string;
    test: string;
    testTo: string;
    testGo: string;
    cancel: string;
    confirm: string;
    confirmYes: string;
    missing: string;
    notes: readonly string[];
  };
  templates: readonly MailComposerTemplate[];
  fields: Readonly<Record<string, string>>;
  audiences: readonly MailComposerAudience[];
  languages: readonly { lang: string; label: string }[];
  draft?: MailDraftValue;
  notice?: { text: string; alert: boolean };
}

const count = (n: number) => n.toLocaleString("en-US");
const fill = (text: string, n: number) => text.replace("{n}", count(n));

function wrap(el: HTMLTextAreaElement, before: string, after: string): string {
  const { selectionStart: a, selectionEnd: b, value } = el;
  return `${value.slice(0, a)}${before}${value.slice(a, b)}${after}${value.slice(b)}`;
}

function listLines(el: HTMLTextAreaElement): string {
  const { selectionStart: a, selectionEnd: b, value } = el;
  const from = value.lastIndexOf("\n", Math.max(0, a - 1)) + (a === 0 ? 0 : 1);
  const start = a === 0 ? 0 : from;
  const endAt = value.indexOf("\n", b);
  const end = endAt < 0 ? value.length : endAt;
  const lines = value
    .slice(start, end)
    .split("\n")
    .map((l) => (/^\s*[-*]\s/.test(l) ? l : `- ${l}`));
  return `${value.slice(0, start)}${lines.join("\n")}${value.slice(end)}`;
}

function MailComposer(props: MailComposerProps): JSX.Element {
  const { id, text } = props;
  const first = props.templates[0]?.name ?? "notice";
  const template = signal(props.draft?.template ?? first);
  const to = signal<MailDraftValue["to"]>(props.draft?.to ?? "all");
  const subject = signal(props.draft?.subject ?? "");
  const versions = signal<Record<string, Record<string, string>>>(
    Object.fromEntries(
      props.languages.map((l) => [l.lang, { ...(props.draft?.versions[l.lang] ?? {}) }]),
    ),
  );
  const lang = signal(props.languages[0]?.lang ?? "en");
  const step = signal<"write" | "confirm" | "test">("write");
  const missing = signal<readonly string[]>([]);
  let message: HTMLTextAreaElement | null = null;
  let frame: HTMLIFrameElement | null = null;

  const chosen = computed(
    () => props.templates.find((t) => t.name === template.value) ?? props.templates[0],
  );
  const audience = computed(
    () => props.audiences.find((a) => a.value === to.value) ?? props.audiences[0],
  );
  const total = () => audience.value?.total ?? 0;
  const initial = {
    lang: lang.peek(),
    draft: JSON.stringify({
      template: template.peek(),
      to: to.peek(),
      subject: subject.peek(),
      versions: {},
    } satisfies MailDraftValue),
  };

  const set = (field: string, value: string) => {
    const l = lang.peek();
    const v = versions.peek();
    versions.value = { ...v, [l]: { ...(v[l] ?? {}), [field]: value } };
    if (step.peek() === "confirm") step.value = "write";
  };

  effect(() => {
    const l = lang.value;
    const d: MailDraftValue = {
      template: template.value,
      to: to.peek(),
      subject: subject.value,
      versions: { [l]: versions.value[l] ?? {}, en: versions.value.en ?? {} },
    };
    const timer = setTimeout(() => {
      const post = document.createElement("form");
      post.method = "post";
      post.action = props.previewUrl;
      post.target = frameName(props.id);
      post.hidden = true;
      for (const [name, value] of Object.entries({ lang: l, draft: JSON.stringify(d) })) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = name;
        input.value = value;
        post.appendChild(input);
      }
      document.body.appendChild(post);
      post.submit();
      post.remove();
    }, 120);
    onCleanup(() => clearTimeout(timer));
  });

  const fit = () => {
    const height = frame?.contentDocument?.documentElement?.scrollHeight ?? 0;
    if (frame !== null && height > 0) frame.style.height = `${height}px`;
  };
  onMount(() => {
    if (frame?.contentDocument?.readyState === "complete") fit();
  });

  const tool = (kind: "bold" | "link" | "list") => {
    const el = message;
    if (el === null) return;
    let next: string;
    if (kind === "bold") next = wrap(el, "**", "**");
    else if (kind === "list") next = listLines(el);
    else {
      const href = window.prompt(text.linkPrompt, "https://");
      if (href === null || href.trim() === "") return;
      next = wrap(el, "[", `](${href.trim()})`);
    }
    set("message", next);
    el.value = next;
    el.focus();
  };

  const write = () => {
    step.value = "write";
  };

  const trySend = () => {
    const lacking: string[] = [];
    if (subject.peek().trim() === "") lacking.push(text.subject);
    for (const f of chosen.peek()?.required ?? []) {
      if ((versions.peek().en?.[f] ?? "").trim() === "") lacking.push(props.fields[f] ?? f);
    }
    missing.value = lacking;
    step.value = lacking.length === 0 ? "confirm" : "write";
  };

  const input = (t: MailComposerTemplate, l: string, f: string) => {
    const label = props.fields[f] ?? f;
    const fieldId = `${id}-${l}-${f}`;
    const value = versions.peek()[l]?.[f] ?? "";
    const required = t.required.includes(f) && l === "en";
    if (f === "message") {
      return (
        <div class="DeskMail-field fld DeskMail-wide">
          <label class="DeskMail-label" for={fieldId}>
            {label}
          </label>
          <div class="DeskMail-bar" role="toolbar" aria-label={text.toolbar}>
            <button
              type="button"
              class="btn DeskMail-bold"
              data-size="small"
              aria-label={text.bold}
              onClick={() => tool("bold")}
            >
              B
            </button>
            <button
              type="button"
              class="btn DeskMail-link"
              data-size="small"
              aria-label={text.link}
              onClick={() => tool("link")}
            >
              {text.link}
            </button>
            <button
              type="button"
              class="btn"
              data-size="small"
              aria-label={text.list}
              onClick={() => tool("list")}
            >
              {text.list}
            </button>
          </div>
          <textarea
            ref={(el) => {
              message = el;
            }}
            id={fieldId}
            rows={7}
            lang={l}
            value={value}
            {...(required ? { "aria-required": true } : {})}
            onInput={(e) => set(f, e.currentTarget.value)}
          />
        </div>
      );
    }
    const short = f === "buttonLabel" || f === "buttonHref";
    return (
      <div class={`DeskMail-field fld ${short ? "" : "DeskMail-wide"}`}>
        <label class="DeskMail-label" for={fieldId}>
          {label}
        </label>
        {f === "wrote" || f === "should" ? (
          <textarea
            id={fieldId}
            rows={2}
            lang={l}
            value={value}
            {...(required ? { "aria-required": true } : {})}
            onInput={(e) => set(f, e.currentTarget.value)}
          />
        ) : (
          <input
            id={fieldId}
            type={f === "buttonHref" ? "url" : "text"}
            lang={l}
            value={value}
            {...(required ? { "aria-required": true } : {})}
            onInput={(e) => set(f, e.currentTarget.value)}
          />
        )}
      </div>
    );
  };

  const hidden = () =>
    Object.entries(versions.value).flatMap(([l, values]) =>
      (chosen.value?.fields ?? [])
        .filter((f) => (values[f] ?? "") !== "")
        .map((f) => <input type="hidden" name={`v.${l}.${f}`} value={values[f]} />),
    );

  return (
    <form class="DeskMail-compose" method="post" action={props.action}>
      <input type="hidden" name="template" value={() => template.value} />
      <input type="hidden" name="to" value={() => to.value} />
      <input type="hidden" name="subject" value={() => subject.value} />
      {hidden}
      <div class="DeskMail-form">
        {props.notice ? (
          <p
            class="DeskMail-notice"
            data-alert={props.notice.alert ? "true" : "false"}
            role="status"
          >
            {props.notice.text}
          </p>
        ) : null}
        <fieldset class="DeskMail-set">
          <legend class="DeskMail-label">{text.template}</legend>
          <div class="DeskMail-cards">
            {props.templates.map((t) => (
              <div
                class="DeskMail-card"
                data-on={() => (t.name === template.value ? "true" : "false")}
              >
                <label class="DeskMail-cardHead">
                  <input
                    type="radio"
                    name={`${id}-template`}
                    value={t.name}
                    checked={t.name === template.peek()}
                    aria-describedby={`${id}-about-${t.name}`}
                    onChange={() => {
                      template.value = t.name;
                      step.value = "write";
                      missing.value = [];
                    }}
                  />
                  <strong>{t.label}</strong>
                </label>
                <span class="DeskMail-small" id={`${id}-about-${t.name}`}>
                  {t.description}
                </span>
              </div>
            ))}
          </div>
        </fieldset>
        <div class="DeskMail-row">
          <div class="DeskMail-field fld">
            <label class="DeskMail-label" for={`${id}-to`}>
              {text.to}
            </label>
            <select
              id={`${id}-to`}
              value={to.peek()}
              onChange={(e) => {
                to.value = e.currentTarget.value as MailDraftValue["to"];
              }}
            >
              {props.audiences.map((a) => (
                <option value={a.value}>{fill(a.label, a.total)}</option>
              ))}
            </select>
          </div>
          <div class="DeskMail-field fld">
            <label class="DeskMail-label" for={`${id}-subject`}>
              {text.subject}
            </label>
            <input
              id={`${id}-subject`}
              type="text"
              value={subject.peek()}
              aria-required={true}
              onInput={(e) => {
                subject.value = e.currentTarget.value;
              }}
            />
          </div>
        </div>
        <div class="tabs">
          <div class="tabs-list" data-kind="group" role="tablist" aria-label={text.languages}>
            {props.languages.map((l) => (
              <button
                type="button"
                role="tab"
                aria-selected={() => l.lang === lang.value}
                onClick={() => {
                  lang.value = l.lang;
                }}
              >
                {() => fill(l.label, audience.value?.byLang[l.lang] ?? 0)}
              </button>
            ))}
          </div>
        </div>
        <div class="DeskMail-fields" role="tabpanel">
          {() => {
            const t = chosen.value;
            const l = lang.value;
            return t?.fields.map((f) => input(t, l, f));
          }}
        </div>
        {() =>
          missing.value.length > 0 ? (
            <p class="DeskMail-notice" data-alert="true" role="alert">
              {text.missing.replace("{fields}", missing.value.join(", "))}
            </p>
          ) : null
        }
        {() =>
          step.value === "confirm" ? (
            <div class="DeskMail-ask">
              <p class="DeskMail-askText">{() => fill(text.confirm, total())}</p>
              <div class="DeskMail-actions">
                <button type="button" class="btn" onClick={write}>
                  {text.cancel}
                </button>
                <button type="submit" class="btn" data-kind="main">
                  {text.confirmYes}
                </button>
              </div>
            </div>
          ) : null
        }
        {() =>
          step.value === "test" ? (
            <div class="DeskMail-ask">
              <div class="DeskMail-field fld">
                <label class="DeskMail-label" for={`${id}-test`}>
                  {text.testTo}
                </label>
                <input id={`${id}-test`} type="email" name="testTo" autocomplete="email" />
              </div>
              <div class="DeskMail-actions">
                <button type="button" class="btn" onClick={write}>
                  {text.cancel}
                </button>
                <button type="submit" class="btn" formaction={props.testAction}>
                  {text.testGo}
                </button>
              </div>
            </div>
          ) : null
        }
        <div class="DeskMail-actions">
          <button
            type="button"
            class="btn"
            onClick={() => {
              step.value = "test";
            }}
          >
            {text.test}
          </button>
          <button type="button" class="btn DeskMail-danger" onClick={trySend}>
            {() => fill(text.send, total())}
          </button>
        </div>
        {text.notes.map((n) => (
          <p class="DeskMail-small">{n}</p>
        ))}
      </div>
      <div class="DeskMail-preview">
        <span class="DeskMail-label">{text.preview}</span>
        <iframe
          ref={(el) => {
            frame = el;
          }}
          class="DeskMail-frame"
          title={text.previewTitle}
          name={frameName(props.id)}
          src={`${props.previewUrl}?lang=${encodeURIComponent(initial.lang)}&draft=${encodeURIComponent(initial.draft)}`}
          onLoad={fit}
        />
      </div>
    </form>
  );
}

export default island("MailComposer", MailComposer);
