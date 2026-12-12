export type Cell = string | number | null;

/** A spreadsheet would run text that starts like a formula, so a quote mark goes in front. */
const isFormula = /^[=+\-@\t\r]/;

function cellText(cell: Cell): string {
  if (cell === null) return '';
  if (typeof cell === 'number') return String(cell);
  const text = isFormula.test(cell) ? `'${cell}` : cell;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** A CSV file. The mark at the start tells Excel that names may have any letters. */
export const toCsv = (columns: string[], rows: Cell[][]): string =>
  `\uFEFF${[columns, ...rows].map((row) => `${row.map(cellText).join(',')}\r\n`).join('')}`;
