import { isUtf8 } from 'node:buffer';
import { parse } from 'csv-parse/sync';
import { clean } from '../utils/text.js';

export function parseCsv<T extends string>(
  input: Buffer,
  expectedHeaders: readonly T[],
): Record<T, string>[] {
  if (!isUtf8(input) || input.includes(0)) {
    throw new Error('Expected UTF-8 CSV without NUL bytes');
  }

  const expected = new Set<string>(expectedHeaders);

  return parse(input, {
    bom: true,
    skip_empty_lines: true,
    columns: (columns: string[]) => {
      const actual = new Set(columns);

      const isValid =
        actual.size === columns.length &&
        actual.size === expected.size &&
        columns.every((column) => expected.has(column));

      if (!isValid) {
        throw new Error('Invalid CSV headers');
      }

      return columns;
    },
  });
}

export function createRowSignature<T extends string>(
    row: Readonly<Record<T, string>>,
    headers: readonly T[],
  ): string {
    return JSON.stringify(
      headers.map((header) => clean(row[header])),
    );
  }