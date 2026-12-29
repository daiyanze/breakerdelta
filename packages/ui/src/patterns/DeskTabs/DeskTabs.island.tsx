/** @jsxImportSource dicranum */
import { signal } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { island } from "../../runtime/island.ts";

export interface DeskTabLink {
  id: string;
  label: string;
  href: string;
  tabId: string;
  panelId: string;
}

export interface DeskTabsListProps {
  label: string;
  tabs: readonly DeskTabLink[];
  selected: string;
}

export function moveTo(key: string, at: number, count: number): number | null {
  if (key === "ArrowRight") return (at + 1) % count;
  if (key === "ArrowLeft") return (at - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return null;
}

function DeskTabs(props: DeskTabsListProps): JSX.Element {
  const selected = signal(props.selected);
  const pick = (tab: DeskTabLink, focus: boolean) => {
    selected.value = tab.id;
    for (const t of props.tabs) {
      const panel = document.getElementById(t.panelId);
      if (panel !== null) panel.hidden = t.id !== tab.id;
    }
    history.replaceState(history.state, "", tab.href);
    if (focus) document.getElementById(tab.tabId)?.focus();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const at = props.tabs.findIndex((t) => t.id === selected.value);
    const next = moveTo(event.key, at, props.tabs.length);
    const tab = next === null ? undefined : props.tabs[next];
    if (tab === undefined) return;
    event.preventDefault();
    pick(tab, true);
  };
  return (
    <div class="tabs">
      <div class="tabs-list" role="tablist" aria-label={props.label} onKeyDown={onKeyDown}>
        {props.tabs.map((t) => {
          const on = () => t.id === selected.value;
          return (
            <a
              role="tab"
              id={t.tabId}
              href={t.href}
              aria-selected={on}
              aria-controls={t.panelId}
              tabindex={() => (on() ? 0 : -1)}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                pick(t, false);
              }}
            >
              {t.label}
            </a>
          );
        })}
      </div>
    </div>
  );
}

export default island("DeskTabs", DeskTabs);
