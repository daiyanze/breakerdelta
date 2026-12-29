/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";

export type DeskRowControl =
  | {
      kind: "number";
      name: string;
      value: number | string;
      min?: number;
      max?: number;
      step?: number | "any";
      invalid?: boolean;
    }
  | {
      kind: "select";
      name: string;
      value: string;
      options: readonly { value: string; label: string }[];
    }
  | {
      kind: "switch";
      name: string;
      checked: boolean;
      value?: string;
      text?: string;
    }
  | {
      kind: "text";
      name: string;
      value: string;
      label: string;
      invalid?: boolean;
    }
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
  labelledBy: string | null;
  describedBy: string | null;
}): JSX.Element {
  const { control, id } = props;
  const named = props.labelledBy === null ? {} : { "aria-labelledby": props.labelledBy };
  const described = props.describedBy === null ? {} : { "aria-describedby": props.describedBy };
  switch (control.kind) {
    case "number":
      return (
        <span class="DeskRow-number fld">
          <input
            type="number"
            id={id}
            name={control.name}
            value={String(control.value)}
            inputmode="decimal"
            {...(control.min === undefined ? {} : { min: control.min })}
            {...(control.max === undefined ? {} : { max: control.max })}
            {...(control.step === undefined ? {} : { step: control.step })}
            {...(control.invalid === true ? { "aria-invalid": true as const } : {})}
            {...named}
            {...described}
          />
        </span>
      );
    case "select":
      return (
        <span class="fld">
          <select id={id} name={control.name} {...named} {...described}>
            {control.options.map((o) => (
              <option value={o.value} selected={o.value === control.value}>
                {o.label}
              </option>
            ))}
          </select>
        </span>
      );
    case "switch":
      return (
        <label class="DeskRow-switch">
          <input
            type="checkbox"
            id={id}
            name={control.name}
            value={control.value ?? "on"}
            checked={control.checked}
            {...named}
            {...described}
          />
          {control.text === undefined ? null : <span>{control.text}</span>}
        </label>
      );
    case "text":
      return (
        <label class="DeskRow-field fld">
          <span>{control.label}</span>
          <input
            type="text"
            id={id}
            name={control.name}
            value={control.value}
            autocomplete="off"
            spellcheck="false"
            {...(control.invalid === true ? { "aria-invalid": true as const } : {})}
            {...described}
          />
        </label>
      );
    case "checks":
      return (
        <span class="DeskRow-checks">
          {control.options.map((o) => (
            <label class="DeskRow-check">
              <input
                type="checkbox"
                name={control.name}
                value={o.value}
                checked={o.checked}
                {...described}
              />
              {o.label}
            </label>
          ))}
        </span>
      );
  }
}

export function DeskRow(props: DeskRowProps): JSX.Element {
  const { id, controls } = props;
  const nameId = `${id}-name`;
  const unitId = `${id}-unit`;
  const helpId = props.help === undefined ? null : `${id}-help`;
  const only = controls.length === 1 ? controls[0] : undefined;
  const labelled = only !== undefined && (only.kind === "number" || only.kind === "select");
  const by = [nameId, ...(props.unit === undefined ? [] : [unitId])].join(" ");
  return (
    <div class="DeskRow" data-row>
      <div class="DeskRow-line">
        {labelled ? (
          <label class="DeskRow-name" id={nameId} for={`${id}-0`}>
            {props.label}
          </label>
        ) : (
          <span class="DeskRow-name" id={nameId}>
            {props.label}
          </span>
        )}
        <span class="DeskRow-end">
          {props.fixed === undefined ? null : <span class="DeskRow-fixed">{props.fixed}</span>}
          {controls.map((control, k) => (
            <Control
              control={control}
              id={`${id}-${k}`}
              labelledBy={
                labelled || control.kind === "checks" || control.kind === "text" ? null : by
              }
              describedBy={helpId}
            />
          ))}
          {props.unit === undefined ? null : (
            <span class="DeskRow-unit" id={unitId}>
              {props.unit}
            </span>
          )}
        </span>
      </div>
      {helpId === null ? null : (
        <p class="DeskRow-help" id={helpId}>
          {props.help}
        </p>
      )}
    </div>
  );
}
