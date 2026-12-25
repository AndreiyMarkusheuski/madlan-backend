import { createHash } from 'node:crypto';

import { CACHE_CONFIG } from '../config/cache.js';

import type {
  SearchFiltersRequest,
} from '../schemas/search-filters.js';

export type SearchCacheScope =
  | 'results'
  | 'recommendations';

const PAGINATION_FIELDS = new Set([
  'page',
  'pageSize',
]);

function normalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(normalize);
  }

  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, item]) => item !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [
          key,
          normalize(item),
        ]),
    );
  }

  return value;
}

export function buildSearchCacheKey(
  scope: SearchCacheScope,
  filters: SearchFiltersRequest,
  generation: string,
): string {
  const searchFilters = Object.fromEntries(
    Object.entries(filters).filter(
      ([key, value]) =>
        !PAGINATION_FIELDS.has(key) &&
        value !== undefined,
    ),
  );

  const normalized = normalize({
    ...searchFilters,

    propertyTypes: filters.propertyTypes
      ? [...filters.propertyTypes].sort()
      : undefined,

    rooms: filters.rooms
      ? [...filters.rooms].sort((a, b) => a - b)
      : undefined,
  });

  const hash = createHash('sha256')
    .update(JSON.stringify(normalized))
    .digest('hex');

  return [
    `${CACHE_CONFIG.search.prefix}${generation}`,
    scope,
    hash,
  ].join(':');
}