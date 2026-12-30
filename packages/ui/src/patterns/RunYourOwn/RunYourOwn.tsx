/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { Band } from "../Band/Band.tsx";

export interface RunWay {
  title: string;
  text: string;
  command?: string;
  link: { href: string; text: string };
}

export interface RunYourOwnProps {
  id: string;
  anchor?: string;
  name: string;
  note?: string;
  link: { href: string; text: string };
  ways: readonly RunWay[];
}

export function RunYourOwn(props: RunYourOwnProps): JSX.Element {
  return (
    <Band
      id={props.id}
      {...(props.anchor === undefined ? {} : { anchor: props.anchor })}
      name={props.name}
      {...(props.note === undefined ? {} : { note: props.note })}
      link={props.link}
    >
      <div class="RunYourOwn">
        {props.ways.map((w) => (
          <div class="RunYourOwn-way">
            <h3 class="RunYourOwn-title">{w.title}</h3>
            <p class="RunYourOwn-text">{w.text}</p>
            {w.command === undefined ? null : (
              <p class="RunYourOwn-text">
                <code class="RunYourOwn-command">{w.command}</code>
              </p>
            )}
            <a class="RunYourOwn-link" href={w.link.href}>
              {w.link.text}
            </a>
          </div>
        ))}
      </div>
    </Band>
  );
}
