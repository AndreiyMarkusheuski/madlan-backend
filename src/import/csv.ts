import { isUtf8 } from 'node:buffer';
import { parse } from 'csv-parse/sync';

export const headers = [
  'deal_id',
  'city',
  'neighborhood',
  'street',
  'property_type',
  'rooms',
  'size_sqm',
  'floor',
  'total_floors',
  'year_built',
  'condition',
  'has_elevator',
  'has_parking',
  'has_balcony',
  'has_safe_room',
  'deal_date',
  'price_nis',
  'price_per_sqm',
  'source',
] as const;

export type CsvRow = Record<(typeof headers)[number], string>;

export function parseCsv(input: Buffer): CsvRow[] {
  if (!isUtf8(input) || input.includes(0)) throw new Error('Expected UTF-8 CSV without NUL bytes');
  const rows: CsvRow[] = parse(input, {
    bom: true,
    columns: (columns: string[]) => {
      if (
        new Set(columns).size !== columns.length ||
        columns.length !== headers.length ||
        headers.some((h) => !columns.includes(h))
      )
        throw new Error('Invalid CSV headers');
      return columns;
    },
    skip_empty_lines: true,
  });
  return rows;
}
