import { createHash } from 'node:crypto';

import type {
  SearchFiltersRequest,
} from '../schemas/search-filters.js';

const EXCLUDED_FIELDS = new Set([
  'page',
  'pageSize',
  'strategy',
]);

export function getHardFilterEntries(
  filters: SearchFiltersRequest,
) {
  return Object.entries(filters).filter(
    ([key, value]) =>
      !EXCLUDED_FIELDS.has(key) &&
      value !== undefined,
  );
}

export function buildSearchId(
  filters: SearchFiltersRequest,
): string {
  const entries = getHardFilterEntries(filters)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => [
      key,
      Array.isArray(value)
        ? [...value].sort()
        : value,
    ]);

  return createHash('sha256')
    .update(JSON.stringify(entries))
    .digest('hex');
}