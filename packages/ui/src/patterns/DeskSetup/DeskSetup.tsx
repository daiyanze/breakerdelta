/** @jsxImportSource dicranum */
import type { Child, JSX } from "dicranum/jsx-runtime";
import { Mascot } from "../Mascot/Mascot.tsx";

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
  catLabel?: string;
  steps: readonly DeskSetupStep[];
  note?: string;
}

function Marker(props: { state: DeskSetupState; n: number }): JSX.Element {
  return (
    <span class="DeskSetup-marker" data-state={props.state} aria-hidden="true">
      {props.state === "done" ? (
        <svg class="DeskSetup-tick" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M3.5 9.5 L7.5 13.5 L14.5 5" />
        </svg>
      ) : (
        props.n
      )}
    </span>
  );
}

export function DeskSetup(props: DeskSetupProps): JSX.Element {
  return (
    <div class="DeskSetup">
      <div class="DeskSetup-art">
        <Mascot
          mascot="delta"
          pose="walking"
          {...(props.catLabel === undefined ? {} : { label: props.catLabel })}
        />
        <p class="DeskSetup-cat">{props.cat}</p>
      </div>
      <div class="DeskSetup-body">
        <h1 class="DeskSetup-title">{props.title}</h1>
        <p class="DeskSetup-intro">{props.intro}</p>
        <ol class="DeskSetup-steps">
          {props.steps.map((step, i) => (
            <li
              class="DeskSetup-step"
              data-state={step.state}
              {...(step.state === "now" ? { "aria-current": "step" } : {})}
            >
              <Marker state={step.state} n={i + 1} />
              <div class="DeskSetup-content">
                <span class="DeskSetup-status">{step.status}</span>
                <h2 class="DeskSetup-name">{step.title}</h2>
                {step.children}
              </div>
            </li>
          ))}
        </ol>
        {props.note === undefined ? null : <p class="DeskSetup-note">{props.note}</p>}
      </div>
    </div>
  );
}

export function DeskSetupStatus(props: { ok: boolean; children: Child }): JSX.Element {
  return (
    <p
      class="DeskSetup-result"
      data-ok={props.ok ? "true" : "false"}
      role={props.ok ? "status" : "alert"}
    >
      {props.ok ? (
        <span class="DeskSetup-square" aria-hidden="true" />
      ) : (
        <svg class="DeskSetup-icon" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M9 2 L16.5 15.5 H1.5 Z" />
          <path d="M9 7 V10.5 M9 12.8 V13" />
        </svg>
      )}
      <span>{props.children}</span>
    </p>
  );
}
