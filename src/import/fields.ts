import { BOOLEAN_VALUES, CITY_ALIASES } from './dictionaries.js';
import { clean } from './text.js';

function parseNumeric(value: string, pattern: RegExp): number | null {
  if (!pattern.test(value)) return null;
  const parsed = Number(value.replace(/,/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}

const decimalPattern = /^-?\d+(?:\.\d+)?$/;
export const parseNumber = (value: string): number | null => parseNumeric(clean(value), decimalPattern);
export const parsePrice = (value: string): number | null =>
  parseNumeric(clean(value).replace(/^₪\s*/, ''), /^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/);
export const parseRooms = (value: string): number | null =>
  parseNumeric(clean(value).replace(/\s*חדרים$/, ''), decimalPattern);
export const parseBoolean = (value: string): boolean | null =>
  BOOLEAN_VALUES.get(clean(value).toLowerCase()) ?? null;
export const normalizeCity = (value: string): string => {
  const normalized = clean(value);
  return CITY_ALIASES.get(normalized.toLowerCase()) ?? normalized;
};
export const isInt32 = (value: number): boolean =>
  Number.isInteger(value) && value >= -2147483648 && value <= 2147483647;
export { parseDealDate } from './date.js';
