/** @jsxImportSource dicranum */
import { Button } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";

export interface DeskListItem {
  id: string;
  lead?: string;
  title?: string;
  lang?: string;
  badge?: string;
  lines?: readonly string[];
  actions?: readonly { href: string; label: string }[];
}

export interface DeskListProps {
  label?: string;
  ordered?: boolean;
  items: readonly DeskListItem[];
}

export function DeskList(props: DeskListProps): JSX.Element {
  const items = props.items.map((item) => (
    <li class="DeskList-item">
      {item.lead === undefined ? null : <span class="DeskList-lead">{item.lead}</span>}
      <div class="DeskList-body">
        {item.title === undefined && item.badge === undefined ? null : (
          <p class="DeskList-head">
            {item.title === undefined ? null : (
              <span
                class="DeskList-title"
                {...(item.lang === undefined ? {} : { lang: item.lang })}
              >
                {item.title}
              </span>
            )}
            {item.badge === undefined ? null : <span class="DeskList-badge">{item.badge}</span>}
          </p>
        )}
        {(item.lines ?? []).map((line) => (
          <p class="DeskList-line">{line}</p>
        ))}
        {item.actions === undefined || item.actions.length === 0 ? null : (
          <p class="DeskList-actions">
            {item.actions.map((a) => (
              <Button href={a.href} size="small">
                {a.label}
              </Button>
            ))}
          </p>
        )}
      </div>
    </li>
  ));
  const label = props.label === undefined ? {} : { "aria-label": props.label };
  return props.ordered === true ? (
    <ol class="DeskList" {...label}>
      {items}
    </ol>
  ) : (
    <ul class="DeskList" {...label}>
      {items}
    </ul>
  );
}
