/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";

type Options = readonly { value: string; label: string }[];

export type DeskFieldControl =
  | { kind: "text" | "search"; name: string; value?: string; required?: boolean }
  | { kind: "secret"; name: string }
  | { kind: "textarea"; name: string; value?: string; rows?: number; required?: boolean }
  | { kind: "select"; name: string; value?: string; options: Options }
  | { kind: "choice"; name: string; value?: string; options: Options }
  | {
      kind: "checks";
      name: string;
      options: readonly { value: string; label: string; lang?: string; checked?: boolean }[];
    };

export interface DeskFieldProps {
  id: string;
  label: string;
  help?: string;
  invalid?: boolean;
  control: DeskFieldControl;
}

export function DeskField(props: DeskFieldProps): JSX.Element {
  const { id, control } = props;
  const helpId = props.help === undefined ? null : `${id}-help`;
  const described = helpId === null ? {} : { "aria-describedby": helpId };
  const invalid = props.invalid === true ? { "aria-invalid": true as const } : {};
  const help =
    helpId === null ? null : (
      <p class="DeskField-help" id={helpId}>
        {props.help}
      </p>
    );
  if (control.kind === "choice" || control.kind === "checks") {
    const options =
      control.kind === "choice"
        ? control.options.map((o, k) => (
            <label class="DeskField-option">
              <input
                type="radio"
                id={`${id}-${k}`}
                name={control.name}
                value={o.value}
                checked={o.value === (control.value ?? control.options[0]?.value)}
                {...described}
              />
              <span>{o.label}</span>
            </label>
          ))
        : control.options.map((o, k) => (
            <label class="DeskField-option">
              <input
                type="checkbox"
                id={`${id}-${k}`}
                name={control.name}
                value={o.value}
                checked={o.checked === true}
                {...described}
              />
              <span {...(o.lang === undefined ? {} : { lang: o.lang })}>{o.label}</span>
            </label>
          ));
    return (
      <fieldset class="DeskField" id={id}>
        <legend class="DeskField-name">{props.label}</legend>
        <div class="DeskField-options">{options}</div>
        {help}
      </fieldset>
    );
  }
  let field: JSX.Element;
  if (control.kind === "textarea") {
    field = (
      <textarea
        id={id}
        name={control.name}
        rows={control.rows ?? 4}
        {...(control.required === true ? { required: true } : {})}
        {...described}
        {...invalid}
      >
        {control.value ?? ""}
      </textarea>
    );
  } else if (control.kind === "select") {
    field = (
      <select id={id} name={control.name} {...described} {...invalid}>
        {control.options.map((o) => (
          <option value={o.value} selected={o.value === control.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  } else if (control.kind === "secret") {
    field = (
      <input
        type="password"
        id={id}
        name={control.name}
        autocomplete="off"
        spellcheck="false"
        {...described}
        {...invalid}
      />
    );
  } else {
    const typed =
      control.kind === "search" ? { type: "search" as const } : { type: "text" as const };
    field = (
      <input
        {...typed}
        id={id}
        name={control.name}
        value={control.value ?? ""}
        {...(control.required === true ? { required: true } : {})}
        {...described}
        {...invalid}
      />
    );
  }
  return (
    <div class="DeskField fld">
      <label class="DeskField-name" for={id}>
        {props.label}
      </label>
      {field}
      {help}
    </div>
  );
}
