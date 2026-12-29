/** The rows of a desk table and what its fields leave of them. No JSX and no clock. */

export interface DeskTableCell {
  /** What the column sorts by. */
  value: string | number;
  /** What it shows, when that is not `value`. */
  text?: string;
  /** Shown as lines of small type instead. */
  lines?: readonly string[];
}

export interface DeskTableRow {
  id: string;
  /** By the column's key. */
  cells: Readonly<Record<string, DeskTableCell>>;
}

/** A cell as text. */
export const shows = (cell: DeskTableCell): string =>
  cell.lines === undefined ? (cell.text ?? String(cell.value)) : cell.lines.join("\n");

/**
 * The rows with every word of `query` somewhere in them, upper or lower
 * case, and with one of `values` in `column` when it is given.
 */
export function findRows(
  rows: readonly DeskTableRow[],
  by: { query: string; column?: string; values?: readonly string[] },
): DeskTableRow[] {
  const words = by.query.toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter((row) => {
    if (by.column !== undefined && by.values !== undefined) {
      const cell = row.cells[by.column];
      if (cell === undefined || !by.values.includes(shows(cell))) return false;
    }
    if (words.length === 0) return true;
    const text = Object.values(row.cells).map(shows).join("\n").toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
