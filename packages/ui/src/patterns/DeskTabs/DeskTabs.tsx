/** @jsxImportSource dicranum */
import type { JSX } from "dicranum/jsx-runtime";
import DeskTabsList from "./DeskTabs.island.tsx";

export { type DeskTabLink, type DeskTabsListProps, moveTo } from "./DeskTabs.island.tsx";

export interface DeskTab {
  id: string;
  label: string;
  href: string;
  title: string;
  note?: string;
  content?: JSX.Element;
  wide?: boolean;
}

export interface DeskTabsProps {
  label: string;
  tabs: readonly DeskTab[];
  selected: string;
}

const tabId = (id: string) => `DeskTabs-tab-${id}`;
const panelId = (id: string) => `DeskTabs-panel-${id}`;

export function DeskTabs(props: DeskTabsProps): JSX.Element {
  const selected = props.tabs.some((t) => t.id === props.selected)
    ? props.selected
    : (props.tabs[0]?.id ?? "");
  return (
    <div class="DeskTabs">
      <DeskTabsList
        label={props.label}
        selected={selected}
        tabs={props.tabs.map((t) => ({
          id: t.id,
          label: t.label,
          href: t.href,
          tabId: tabId(t.id),
          panelId: panelId(t.id),
        }))}
      />
      {props.tabs.map((t) => (
        <section
          class={t.wide === true ? "DeskTabs-panel DeskTabs-wide" : "DeskTabs-panel"}
          role="tabpanel"
          id={panelId(t.id)}
          aria-labelledby={tabId(t.id)}
          hidden={t.id !== selected}
        >
          <div class="DeskTabs-head">
            <h1 class="DeskTabs-title">{t.title}</h1>
            {t.note === undefined ? null : <p class="DeskTabs-note">{t.note}</p>}
          </div>
          {t.content ?? null}
        </section>
      ))}
    </div>
  );
}
