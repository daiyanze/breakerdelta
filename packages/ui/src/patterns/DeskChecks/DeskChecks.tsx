/** @jsxImportSource dicranum */
import { Check } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";

export interface DeskChecksProps {
  id: string;
  label: string;
  name: string;
  options: readonly { value: string; label: string; lang?: string; checked?: boolean }[];
}

export function DeskChecks({ id, label, name, options }: DeskChecksProps): JSX.Element {
  return (
    <fieldset class="radios" id={id}>
      <legend>{label}</legend>
      <div class="radios-list">
        {options.map((o, k) => (
          <div {...(o.lang === undefined ? {} : { lang: o.lang })}>
            <Check
              id={`${id}-${k}`}
              name={name}
              value={o.value}
              label={o.label}
              checked={o.checked === true}
            />
          </div>
        ))}
      </div>
    </fieldset>
  );
}
