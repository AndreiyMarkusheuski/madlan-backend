import { DateTime } from 'luxon';

import { clean } from '../utils/text.js';

export type DatePrecision = 'MONTH' | 'DAY';

export interface ParsedDealDate {
  dealDate: Date;
  datePrecision: DatePrecision;
}

const DATE_FORMATS = [
  {
    pattern: /^\d{4}-\d{2}-\d{2}$/,
    format: 'yyyy-MM-dd',
    precision: 'DAY',
  },
  {
    pattern: /^\d{2}\/\d{2}\/\d{4}$/,
    format: 'dd/MM/yyyy',
    precision: 'DAY',
  },
  {
    pattern: /^\d{2}\.\d{2}\.\d{4}$/,
    format: 'dd.MM.yyyy',
    precision: 'DAY',
  },
  {
    pattern: /^[A-Za-z]{3} \d{4}$/,
    format: 'MMM yyyy',
    precision: 'MONTH',
  },
] as const;

export function parseDealDate(
  input: string,
): ParsedDealDate | null {
  const value = clean(input);

  const matched = DATE_FORMATS.find(({ pattern }) =>
    pattern.test(value),
  );

  if (!matched) {
    return null;
  }

  const date = DateTime.fromFormat(value, matched.format, {
    zone: 'UTC',
    locale: 'en',
  });

  if (!date.isValid || date.year < 100) {
    return null;
  }

  return {
    dealDate: date.toJSDate(),
    datePrecision: matched.precision,
  };
}