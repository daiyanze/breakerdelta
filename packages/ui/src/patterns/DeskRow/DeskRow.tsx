/** @jsxImportSource dicranum */
import { Check, Item } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";

export type DeskRowControl =
  | {
      kind: "number" | "text" | "lines";
      name: string;
      value: number | string;
      label?: string;
      min?: number;
      step?: number | "any";
      invalid?: boolean;
    }
  | {
      kind: "select";
      name: string;
      value: string;
      options: readonly { value: string; label: string }[];
      invalid?: boolean;
    }
  | { kind: "switch"; name: string; checked: boolean; value?: string; text: string }
  | {
      kind: "checks";
      name: string;
      options: readonly { value: string; label: string; checked: boolean }[];
    };

export interface DeskRowProps {
  id: string;
  label: string;
  unit?: string;
  fixed?: string;
  help?: string;
  controls: readonly DeskRowControl[];
}

function Control(props: {
  control: DeskRowControl;
  id: string;
  row: string;
  help: string | undefined;
}): JSX.Element {
  const { control, id, row } = props;
  const described = props.help === undefined ? {} : { "aria-describedby": props.help };
  if (control.kind === "switch") {
    return (
      <Check
        toggle
        id={id}
        name={control.name}
        value={control.value ?? "on"}
        checked={control.checked}
        label={control.text}
        aria-label={`${row}: ${control.text}`}
      />
    );
  }
  if (control.kind === "checks") {
    return (
      <>
        {control.options.map((o, k) => (
          <Check
            id={`${id}-${k}`}
            name={control.name}
            value={o.value}
            checked={o.checked}
            label={o.label}
          />
        ))}
      </>
    );
  }
  const set = {
    id,
    name: control.name,
    ...described,
    ...(control.invalid === true ? { "aria-invalid": "true" as const } : {}),
  };
  if (control.kind === "select") {
    return (
      <span class="fld">
        <select {...set} value={control.value}>
          {control.options.map((o) => (
            <option value={o.value}>{o.label}</option>
          ))}
        </select>
      </span>
    );
  }
  return (
    <span class="fld">
      {control.label === undefined ? null : <label for={id}>{control.label}</label>}
      {control.kind === "lines" ? (
        <textarea {...set} rows={2} spellcheck="false" value={String(control.value)} />
      ) : (
        <input
          {...set}
          type={control.kind}
          {...(control.kind === "number"
            ? { inputmode: "decimal", min: control.min, step: control.step }
            : { autocomplete: "off", spellcheck: "false" })}
          value={String(control.value)}
        />
      )}
    </span>
  );
}

export function DeskRow(props: DeskRowProps): JSX.Element {
  const { id, controls } = props;
  const helpId = props.help === undefined ? undefined : `${id}-help`;
  const first = controls[0];
  const named =
    first !== undefined &&
    first.kind !== "switch" &&
    first.kind !== "checks" &&
    !("label" in first);
  return (
    <Item
      title={
        named ? (
          <label id={`${id}-name`} for={`${id}-0`}>
            {props.label}
          </label>
        ) : (
          <span id={`${id}-name`}>{props.label}</span>
        )
      }
      note={props.help === undefined ? undefined : <span id={helpId}>{props.help}</span>}
      end={
        <>
          {props.fixed}
          {controls.map((control, k) => (
            <Control control={control} id={`${id}-${k}`} row={props.label} help={helpId} />
          ))}
          {props.unit}
        </>
      }
    />
  );
}
