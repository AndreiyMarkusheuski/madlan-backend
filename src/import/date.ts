import { DateTime } from 'luxon';
import { clean } from './text.js';

export function parseDealDate(input: string): { dealDate: Date; datePrecision: 'MONTH' | 'DAY' } | null {
  const value = clean(input);
  let format: string;
  let datePrecision: 'MONTH' | 'DAY' = 'DAY';
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) format = 'yyyy-MM-dd';
  else if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) format = 'dd/MM/yyyy';
  else if (/^\d{2}\.\d{2}\.\d{4}$/.test(value)) format = 'dd.MM.yyyy';
  else if (/^[A-Za-z]{3} \d{4}$/.test(value)) {
    format = 'MMM yyyy';
    datePrecision = 'MONTH';
  } else return null;

  const date = DateTime.fromFormat(value, format, { zone: 'UTC', locale: 'en' });
  if (!date.isValid || date.year < 100) return null;
  return { dealDate: date.toJSDate(), datePrecision };
}
