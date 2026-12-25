import { BOOLEAN_VALUES, CITY_ALIASES } from './dictionaries.js';
import { clean } from '../utils/text.js';

const DECIMAL_PATTERN = /^-?\d+(?:\.\d+)?$/;

const PRICE_PATTERN =
  /^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/;

const CURRENCY_PREFIX_PATTERN = /^₪\s*/;
const ROOMS_SUFFIX_PATTERN = /\s*חדרים$/;

const INT32_MIN = -2147483648;
const INT32_MAX = 2147483647;

function parseNumeric(
  value: string,
  pattern: RegExp,
): number | null {
  if (!pattern.test(value)) {
    return null;
  }

  const parsed = Number(value.replace(/,/g, ''));

  return Number.isFinite(parsed) ? parsed : null;
}

export function parseNumber(value: string): number | null {
  return parseNumeric(clean(value), DECIMAL_PATTERN);
}

export function parsePrice(value: string): number | null {
  const normalized = clean(value).replace(
    CURRENCY_PREFIX_PATTERN,
    '',
  );

  return parseNumeric(normalized, PRICE_PATTERN);
}

export function parseRooms(value: string): number | null {
  const normalized = clean(value).replace(
    ROOMS_SUFFIX_PATTERN,
    '',
  );

  return parseNumeric(normalized, DECIMAL_PATTERN);
}

export function parseBoolean(value: string): boolean | null {
  return BOOLEAN_VALUES.get(clean(value).toLowerCase()) ?? null;
}

export function normalizeCity(value: string): string {
  const normalized = clean(value);

  return CITY_ALIASES.get(normalized.toLowerCase()) ?? normalized;
}

export function isInt32(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= INT32_MIN &&
    value <= INT32_MAX
  );
}

export { parseDealDate } from './date.js';