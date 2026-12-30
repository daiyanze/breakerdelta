/** @jsxImportSource dicranum */
import { Button, Check, RadioGroup, signal } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { island } from "../../runtime/island.ts";
import { DeskField } from "../DeskField/DeskField.ts";

export interface MailAddProps {
  id: string;
  action: string;
  text: {
    emails: string;
    edition: string;
    language: string;
    how: string;
    button: string;
    asked: string;
    note: string;
  };
  editions: readonly { value: string; label: string }[];
  languages: readonly { value: string; label: string }[];
  hows: readonly { value: "confirm" | "confirmed"; label: string; help: string }[];
  value?: { emails: string; edition: string; lang: string; how: string; asked: boolean };
}

export const lines = (text: string) => text.split(/\r?\n/).filter((l) => l.trim() !== "").length;

function MailAdd(props: MailAddProps): JSX.Element {
  const { id, text, value } = props;
  const emails = signal(value?.emails ?? "");
  const how = signal(value?.how ?? props.hows[0]?.value ?? "confirm");
  return (
    <form class="form" method="post" action={props.action}>
      <DeskField
        id={`${id}-emails`}
        name="emails"
        type="textarea"
        label={text.emails}
        hint={text.note}
        value={emails.peek()}
        onInput={(e) => {
          emails.value = e.currentTarget.value;
        }}
      />
      <div class="form-row">
        <DeskField
          id={`${id}-edition`}
          name="edition"
          label={text.edition}
          options={props.editions}
          value={value?.edition ?? props.editions[0]?.value}
        />
        <DeskField
          id={`${id}-lang`}
          name="lang"
          label={text.language}
          options={props.languages}
          value={value?.lang ?? props.languages[0]?.value}
        />
      </div>
      <RadioGroup
        id={`${id}-how`}
        name="how"
        label={text.how}
        value={how}
        options={props.hows.map((h) => ({ value: h.value, label: h.label, hint: h.help }))}
      />
      <Check
        id={`${id}-asked`}
        name="asked"
        value="yes"
        label={text.asked}
        checked={value?.asked === true}
      />
      <div class="form-foot">
        <Button type="submit">
          {() => text.button.replace("{n}", lines(emails.value).toLocaleString("en-US"))}
        </Button>
      </div>
    </form>
  );
}

export default island("MailAdd", MailAdd);
