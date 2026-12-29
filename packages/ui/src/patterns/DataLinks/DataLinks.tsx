/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import { Band } from "../Band/Band.tsx";

export interface DataLink {
  title: string;
  text: string;
  href?: string;
}

export interface DataLinksProps {
  id: string;
  anchor?: string;
  name: string;
  note?: string;
  items: readonly DataLink[];
}

export function DataLinks(props: DataLinksProps): JSX.Element {
  return (
    <Band
      id={props.id}
      {...(props.anchor === undefined ? {} : { anchor: props.anchor })}
      name={props.name}
      {...(props.note === undefined ? {} : { note: props.note })}
    >
      <ul class="DataLinks">
        {props.items.map((item) => {
          const inside = (
            <>
              <span class="DataLinks-title">{item.title}</span>
              <span class="DataLinks-text">{item.text}</span>
            </>
          );
          return (
            <li class="DataLinks-cell">
              {item.href === undefined ? (
                <div class="DataLinks-item">{inside}</div>
              ) : (
                <a class="DataLinks-item" href={item.href}>
                  {inside}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </Band>
  );
}
