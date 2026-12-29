/** @jsxImportSource dicranum */
/**
 * A search field over a long list of settings rows (ADR 0046, step 3): the
 * source groups. It hides the rows whose name does not hold what was typed;
 * they stay in the form, so saving sends every one of them. Without script
 * the field does nothing, so it shows only once the island runs.
 */
import { effect, type Filter, onMount, signal, TextFilter } from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { island } from "../../runtime/island.ts";
import { type DataDeskWords, fill, filterWordsOf } from "../DataDesk/words.ts";

export interface DeskFindProps {
  id: string;
  label: string;
  placeholder: string;
  /** The ids of the rows, in order; a row's name is its `<id>-name`. */
  rows: readonly string[];
  /** "{count} of {of}": how many rows show. */
  count: string;
  words: DataDeskWords;
  /** Shown from the start, for the catalog. */
  shown?: boolean;
}

function DeskFind(props: DeskFindProps): JSX.Element {
  const ready = signal(props.shown === true);
  const query = signal<Filter>({});
  const left = signal(props.rows.length);
  onMount(() => {
    ready.value = true;
  });
  effect(() => {
    const words = (query.value.text ?? "").toLowerCase().split(/\s+/).filter(Boolean);
    let count = 0;
    for (const id of props.rows) {
      const name = document.getElementById(`${id}-name`);
      const row = name?.closest<HTMLElement>("[data-row]");
      if (!name || !row) continue;
      const text = (name.textContent ?? "").toLowerCase();
      // A row with a wrong value stays: the browser cannot point at a hidden
      // field, and Save would do nothing without a word.
      row.hidden =
        !words.every((word) => text.includes(word)) && row.querySelector(":invalid") === null;
      if (!row.hidden) count += 1;
    }
    if (words.length > 0 || count > 0) left.value = count;
  });
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Enter in the field would send the settings form it stands in.
    <div
      class="DeskFind"
      hidden={() => !ready.value}
      onKeyDown={(event) => {
        if (event.key === "Enter" && event.target instanceof HTMLInputElement) {
          event.preventDefault();
        }
      }}
    >
      <TextFilter
        id={props.id}
        label={props.label}
        placeholder={props.placeholder}
        value={query}
        words={filterWordsOf(props.words)}
      />
      <p class="DeskFind-count" role="status">
        {() => fill(props.count, { count: left.value, of: props.rows.length })}
      </p>
    </div>
  );
}

export default island("DeskFind", DeskFind);
