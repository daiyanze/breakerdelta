/** @jsxImportSource dicranum */
import type { Child, JSX } from "dicranum/jsx-runtime";
import { Mascot } from "../Mascot/Mascot.tsx";

export interface DeskWelcomeProps {
  pose: "sitting" | "walking";
  poseLabel?: string;
  caption?: string;
  title: string;
  intro?: Child;
  note?: string;
  children?: Child;
}

export function DeskWelcome(props: DeskWelcomeProps): JSX.Element {
  return (
    <div class="DeskWelcome">
      <div class="DeskWelcome-art">
        <Mascot
          mascot="delta"
          pose={props.pose}
          {...(props.poseLabel === undefined ? {} : { label: props.poseLabel })}
        />
        {props.caption === undefined ? null : <p class="form-hint">{props.caption}</p>}
      </div>
      <div class="DeskWelcome-body">
        <h1 class="DeskWelcome-title">{props.title}</h1>
        {props.intro === undefined ? null : <p>{props.intro}</p>}
        {props.children}
        {props.note === undefined ? null : <p class="form-hint">{props.note}</p>}
      </div>
    </div>
  );
}
