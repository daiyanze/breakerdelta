/** @jsxImportSource dicranum */
import {
  type Column,
  computed,
  createTable,
  DataTable,
  type Filter,
  localSource,
  MultiSelect,
  signal,
  TextFilter,
} from "dicranum";
import type { JSX } from "dicranum/jsx-runtime";
import { island } from "../../runtime/island.ts";
import { type DataDeskWords, filterWordsOf, tableWordsOf } from "../DataDesk/words.ts";
import { type DeskTableRow, findRows, shows } from "./rows.ts";

export type { DeskTableCell, DeskTableRow } from "./rows.ts";

export interface DeskTableColumn {
  key: string;
  label: string;
  align?: "end";
  nowrap?: boolean;
}

export interface DeskTableProps {
  id: string;
  label: string;
  columns: readonly DeskTableColumn[];
  rows: readonly DeskTableRow[];
  search: { label: string; placeholder: string };
  choice?: { column: string; label: string };
  words: DataDeskWords;
}

function DeskTable(props: DeskTableProps): JSX.Element {
  const { id, choice } = props;
  const query = signal<Filter>({});
  const picked = signal<Filter>({});
  const shown = computed(() =>
    findRows(props.rows, {
      query: query.value.text ?? "",
      ...(choice === undefined || picked.value.in === undefined
        ? {}
        : { column: choice.column, values: picked.value.in }),
    }),
  );
  const columns: Column<DeskTableRow>[] = props.columns.map((c) => ({
    key: c.key,
    label: c.label,
    value: (r) => r.cells[c.key]?.value ?? "",
    cell: (r) => {
      const cell = r.cells[c.key];
      if (cell?.lines === undefined) return cell?.text ?? String(cell?.value ?? "");
      return cell.lines.map((line) => <p class="DeskTable-line">{line}</p>);
    },
    ...(c.align === undefined ? {} : { align: c.align }),
    ...(c.nowrap === true ? { nowrap: true } : {}),
  }));
  const table = createTable<DeskTableRow>({
    columns,
    key: (r) => r.id,
    source: localSource(() => shown.value, columns),
    size: 25,
    words: tableWordsOf(props.words),
  });
  const words = filterWordsOf(props.words);
  const values = new Set(
    choice === undefined
      ? []
      : props.rows.flatMap((r) => {
          const cell = r.cells[choice.column];
          return cell === undefined ? [] : [shows(cell)];
        }),
  );
  return (
    <div class="DeskTable">
      {props.rows.length === 0 ? null : (
        // biome-ignore lint/a11y/useSemanticElements: a fieldset cannot be a flex row in every browser.
        <div class="DeskTable-fields" role="group" aria-label={props.label}>
          <TextFilter
            id={`${id}-query`}
            label={props.search.label}
            placeholder={props.search.placeholder}
            value={query}
            words={words}
          />
          {choice === undefined ? null : (
            <MultiSelect
              id={`${id}-choice`}
              label={choice.label}
              items={[...values].map((v) => ({ value: v, label: v }))}
              value={picked}
              words={words}
            />
          )}
        </div>
      )}
      <DataTable
        label={props.label}
        table={table}
        filters="none"
        narrow="cards"
        empty={props.rows.length === 0 ? props.words.empty : props.words.none}
      />
    </div>
  );
}

export default island("DeskTable", DeskTable);
