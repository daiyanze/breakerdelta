/** @jsxImportSource dicranum */
/**
 * The subscribe form itself (#145, board 32), an island for what happens
 * between a press of the button and the server's answer. `SubscribeForm.tsx`
 * renders it for every state but `sent`, which replaces the form.
 *
 * On submit it checks the address (`onSubmit` in `form.ts`), never while
 * the reader types. An address that is not whole stops the post, marks the
 * field and puts the message under it, the typed text kept. A whole one is
 * posted as the form would be without scripts, and until the next page
 * comes the field is read-only and the button disabled with "Sending…", so
 * it cannot be pressed twice. The server's answer (#81) is a new page that
 * passes `answer`. Messages are in a `role="status"` region that is always
 * there, so a change to it is read out; the field points at it with
 * `aria-describedby`. Errors have an icon and words, not only red. With
 * `choice`, a select of what to subscribe to comes before the field; it is
 * never disabled, since a disabled field is not posted.
 *
 * A server's answer comes on a new page with its message already there,
 * which a live region does not read out; so the field has `autofocus`
 * then, and a screen reader reads the message through the field's
 * description. It works without scripts too.
 *
 * Without scripts the form posts as it is, and the browser checks the
 * field's `type="email"` on submit. A page brought back from the browser's
 * cache while sending (the Back button) starts over.
 *
 * It imports `island.ts` directly, not the runtime's index, so the renderer
 * never reaches its browser bundle.
 */
import { listen, onMount, signal } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { Button } from "../../primitives/Button/Button.tsx";
import { island } from "../../runtime/island.ts";
import { Mascot } from "../Mascot/Mascot.tsx";
import { onSubmit, type SubscribeFieldProps } from "./form.ts";

type Phase = "resting" | "sending" | "invalid" | "already" | "failed";

function WarningIcon(): JSX.Element {
  // The design system's interface icon: an 18px board, a 1.8px line (board 32).
  return (
    <svg class="SubscribeForm-icon" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M9 2 L16.5 15.5 H1.5 Z" />
      <path d="M9 7 V10.5 M9 12.8 V13" />
    </svg>
  );
}

function SubscribeForm(props: SubscribeFieldProps): JSX.Element {
  const { answer } = props;
  const phase = signal<Phase>(props.start === "sending" ? "sending" : (answer?.kind ?? "resting"));
  const reports = props.reports?.chosen ?? props.reports?.options.map((o) => o.value) ?? [];
  // Set once the island runs: the browser's own check gives way to `onSubmit`.
  const scripted = signal(false);

  onMount(() => {
    scripted.value = true;
    listen(window, "pageshow", (e) => {
      if (e.persisted && phase.peek() === "sending") phase.value = "resting";
    });
  });

  const sending = () => phase.value === "sending";
  const submit = (e: SubmitEvent) => {
    if (sending()) {
      e.preventDefault();
      return;
    }
    const field = (e.currentTarget as HTMLFormElement).elements.namedItem("email");
    if (!(field instanceof HTMLInputElement)) return;
    const next = onSubmit(field.value);
    phase.value = next;
    if (next === "invalid") {
      e.preventDefault();
      field.focus();
    }
  };

  const message = () => {
    if (phase.value === "invalid") return { error: true, text: props.invalid };
    if (phase.value === "failed" && answer?.kind === "failed")
      return { error: true, text: answer.text };
    if (phase.value === "already" && answer?.kind === "already")
      return { error: false, text: answer.text };
    return null;
  };
  const messageId = `${props.id}-message`;
  const button = () =>
    sending()
      ? props.sending
      : phase.value === "failed" && answer?.kind === "failed"
        ? answer.retry
        : props.button;

  return (
    <div class="SubscribeForm" data-state={() => phase.value}>
      <form
        class="SubscribeForm-form"
        method="post"
        action={props.action}
        novalidate={() => scripted.value}
        onSubmit={submit}
      >
        {props.art === undefined ? (
          <label class="SubscribeForm-label" for={props.id}>
            {props.label}
          </label>
        ) : (
          <div class="SubscribeForm-heading">
            <label class="SubscribeForm-label" for={props.id}>
              {props.label}
            </label>
            <Mascot mascot="breaker" pose="letter" label={props.art} />
          </div>
        )}
        {props.choice === undefined ? null : (
          <>
            <label class="SubscribeForm-choice-label" for={`${props.id}-choice`}>
              {props.choice.label}
            </label>
            <select class="SubscribeForm-choice" id={`${props.id}-choice`} name={props.choice.name}>
              {props.choice.options.map((o) => (
                <option value={o.value} selected={o.value === props.choice?.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </>
        )}
        {props.reports === undefined ? null : (
          // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be a flex row in every browser.
          <div class="SubscribeForm-reports" role="group" aria-labelledby={`${props.id}-reports`}>
            <span class="SubscribeForm-reports-legend" id={`${props.id}-reports`}>
              {props.reports.legend}
            </span>
            {props.reports.options.map((o) => (
              <label
                class="SubscribeForm-report"
                {...(props.reports?.stamp === undefined
                  ? {}
                  : { "data-stamp": props.reports.stamp })}
              >
                <input
                  type="checkbox"
                  name="reports"
                  value={o.value}
                  checked={reports.includes(o.value)}
                />
                <span>{o.label}</span>
                {o.note === undefined ? null : <small class="SubscribeForm-when">{o.note}</small>}
              </label>
            ))}
            <input type="hidden" name="reports-form" value="1" />
          </div>
        )}
        <input
          class="SubscribeForm-field"
          id={props.id}
          name="email"
          type="email"
          autocomplete="email"
          required
          placeholder={props.placeholder}
          value={props.value ?? ""}
          readonly={sending}
          aria-invalid={() => (phase.value === "invalid" ? "true" : undefined)}
          aria-describedby={() => (message() === null ? undefined : messageId)}
          autofocus={answer !== undefined && phase.peek() !== "sending"}
        />
        <button class="SubscribeForm-submit" type="submit" disabled={sending}>
          {button}
        </button>
        {props.since === undefined ? null : (
          <input type="hidden" name="since" value={props.since} />
        )}
        {props.trap === undefined ? null : (
          // The bot check's trap: off the screen, out of the tab order and
          // hidden from screen readers, so only a bot fills it in.
          <div class="SubscribeForm-trap" aria-hidden="true">
            <label for={`${props.id}-website`}>{props.trap}</label>
            <input
              id={`${props.id}-website`}
              name="website"
              type="text"
              tabindex={-1}
              autocomplete="off"
              value=""
            />
          </div>
        )}
        {props.privacy === undefined ? null : (
          <a class="SubscribeForm-privacy" href={props.privacy.href}>
            {props.privacy.text}
          </a>
        )}
      </form>
      <p
        class="SubscribeForm-message"
        id={messageId}
        role="status"
        data-error={() => message()?.error === true}
      >
        {() => {
          const said = message();
          return said === null ? null : (
            <>
              {said.error ? <WarningIcon /> : null}
              <span>{said.text}</span>
            </>
          );
        }}
      </p>
      {() =>
        phase.value === "already" && answer?.kind === "already" && answer.resend !== undefined ? (
          <form class="SubscribeForm-resend" method="post" action={answer.resend.action}>
            {/* The address the server answered for, not what the field holds since. */}
            <input type="hidden" name="email" value={props.value ?? ""} />
            <Button variant="secondary" type="submit">
              {answer.resend.text}
            </Button>
          </form>
        ) : null
      }
    </div>
  );
}

export default island("SubscribeForm", SubscribeForm);
