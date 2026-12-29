/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { Band } from "../Band/Band.tsx";

export interface WhoSide {
  title: string;
  items: readonly string[];
  note?: string;
}

export interface WhoDoesWhatProps {
  id: string;
  anchor?: string;
  name: string;
  note?: string;
  model: WhoSide;
  code: WhoSide;
}

function Side(props: { side: WhoSide; who: "model" | "code" }): JSX.Element {
  const { side } = props;
  return (
    <div class="WhoDoesWhat-side" data-who={props.who}>
      <h3 class="WhoDoesWhat-title">{side.title}</h3>
      <ul class="WhoDoesWhat-list">
        {side.items.map((item) => (
          <li class="WhoDoesWhat-item">{item}</li>
        ))}
      </ul>
      {side.note === undefined ? null : <p class="WhoDoesWhat-note">{side.note}</p>}
    </div>
  );
}

export function WhoDoesWhat(props: WhoDoesWhatProps): JSX.Element {
  return (
    <Band
      id={props.id}
      {...(props.anchor === undefined ? {} : { anchor: props.anchor })}
      name={props.name}
      {...(props.note === undefined ? {} : { note: props.note })}
    >
      <div class="WhoDoesWhat">
        <Side side={props.model} who="model" />
        <Side side={props.code} who="code" />
      </div>
    </Band>
  );
}
