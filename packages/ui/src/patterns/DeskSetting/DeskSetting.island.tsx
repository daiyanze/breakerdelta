/** @jsxImportSource dicranum */
import { signal } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { island } from "../../runtime/island.ts";

export interface DeskSettingOption {
  value: string;
  label: string;
  help: string;
}

export interface DeskSettingProps {
  id: string;
  label: string;
  note?: string;
  options: readonly DeskSettingOption[];
  value: string;
  name?: string;
}

function DeskSetting(props: DeskSettingProps): JSX.Element {
  const value = signal(props.value);
  const picked = () => props.options.find((o) => o.value === value.value) ?? props.options[0];
  const start = picked();
  const helpId = `${props.id}-help`;
  return (
    <div class="DeskSetting">
      <div class="DeskSetting-line">
        <label class="DeskSetting-name" for={props.id}>
          {props.label}
        </label>
        <span class="DeskSetting-pick fld">
          <select
            id={props.id}
            {...(props.name === undefined ? {} : { name: props.name })}
            aria-describedby={helpId}
            onChange={(event) => {
              value.value = event.currentTarget.value;
            }}
          >
            {props.options.map((o) => (
              <option value={o.value} selected={o.value === start?.value}>
                {o.label}
              </option>
            ))}
          </select>
        </span>
      </div>
      {props.note === undefined ? null : <p class="DeskSetting-note">{props.note}</p>}
      <p class="DeskSetting-help" id={helpId} aria-live="polite">
        {() => picked()?.help ?? ""}
      </p>
    </div>
  );
}

export default island("DeskSetting", DeskSetting);
