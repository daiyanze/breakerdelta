export interface DeskTableCell {
  value: string | number;
  text?: string;
  lines?: readonly string[];
}

export interface DeskTableRow {
  id: string;
  cells: Readonly<Record<string, DeskTableCell>>;
}

export const shows = (cell: DeskTableCell): string =>
  cell.lines === undefined ? (cell.text ?? String(cell.value)) : cell.lines.join("\n");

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
