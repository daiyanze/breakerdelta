/** @jsxImportSource dicranum */
/**
 * A table on the desk (ADR 0046, step 3): the scans, the mail's recent
 * sends. dicranum's `DataTable` in the newspaper theme, sorted by a click on a
 * heading, with a search field over every cell and, where the page names a
 * column for it, a list to pick that column's values from. The server writes
 * the first page of rows, so it reads without script.
 *
 * Text is finished, in the page's language. A cell's `value` is what it
 * sorts by and `text` what it shows, so a time sorts as a number and reads
 * as a time.
 */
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
  /** The heading. */
  label: string;
  /** Numbers stand at the end. */
  align?: "end";
  /** Kept on one line: a time. */
  nowrap?: boolean;
}

export interface DeskTableProps {
  /** Unique on the page: the fields' ids start with it. */
  id: string;
  /** The table's accessible name. */
  label: string;
  columns: readonly DeskTableColumn[];
  rows: readonly DeskTableRow[];
  /** The search field over the table. */
  search: { label: string; placeholder: string };
  /** The column whose values can be picked from, with the field's name. */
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
        // The rows are filtered here, before dicranum sees them, so only this
        // knows a table with no match from one with no rows at all.
        empty={props.rows.length === 0 ? props.words.empty : props.words.none}
      />
    </div>
  );
}

export default island("DeskTable", DeskTable);
