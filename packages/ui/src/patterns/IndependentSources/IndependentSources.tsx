/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { Band } from "../Band/Band.tsx";

export interface SourceRole {
  name: string;
  text: string;
  kind: "origin" | "pickup";
}

export interface IndependentSourcesProps {
  id: string;
  name: string;
  text: string;
  roles: readonly SourceRole[];
  rule: string;
  link: { href: string; text: string };
}

export function IndependentSources(props: IndependentSourcesProps): JSX.Element {
  return (
    <Band id={props.id} name={props.name} link={props.link}>
      <div class="IndependentSources">
        <p class="IndependentSources-text">{props.text}</p>
        <ul class="IndependentSources-roles">
          {props.roles.map((r) => (
            <li class="IndependentSources-role">
              <span class="IndependentSources-swatch" data-kind={r.kind} aria-hidden="true" />
              <span>
                <strong>{r.name}</strong> {r.text}
              </span>
            </li>
          ))}
        </ul>
        <p class="IndependentSources-text">{props.rule}</p>
      </div>
    </Band>
  );
}
