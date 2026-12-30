/** @jsxImportSource dicranum */
import type { Child, JSX } from "dicranum/jsx-runtime";
import { DeskPart } from "../DeskPart/DeskPart.tsx";
import { DeskWelcome } from "../DeskWelcome/DeskWelcome.tsx";

export type DeskSetupState = "done" | "now" | "todo";

export interface DeskSetupStep {
  state: DeskSetupState;
  status: string;
  title: string;
  children?: Child;
}

export interface DeskSetupProps {
  title: string;
  intro: string;
  cat: string;
  catLabel: string;
  steps: readonly DeskSetupStep[];
  note: string;
}

export function DeskSetup(props: DeskSetupProps): JSX.Element {
  return (
    <DeskWelcome
      pose="walking"
      poseLabel={props.catLabel}
      caption={props.cat}
      title={props.title}
      intro={props.intro}
      note={props.note}
    >
      <ol class="DeskSetup-steps">
        {props.steps.map((step, i) => (
          <li
            class="DeskSetup-step"
            data-state={step.state}
            {...(step.state === "now" ? { "aria-current": "step" } : {})}
          >
            <span class="DeskSetup-marker" aria-hidden="true">
              {step.state === "done" ? "✓" : i + 1}
            </span>
            <DeskPart id={`setup-step-${i + 1}`} title={step.title} note={step.status}>
              {step.children}
            </DeskPart>
          </li>
        ))}
      </ol>
    </DeskWelcome>
  );
}
