import { createHash } from 'node:crypto';

import { CACHE_CONFIG } from '../config/cache.js';

import type {
  SearchFiltersRequest,
} from '../schemas/search-filters.js';

function normalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(normalize);
  }

  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, value]) => value !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => [
          key,
          normalize(value),
        ]),
    );
  }

  return value;
}

export function buildSearchCacheKey(
  filters: SearchFiltersRequest,
  generation: string,
): string {
  const {
    page,
    pageSize,
    ...searchParameters
  } = filters;

  const hash = createHash('sha256')
    .update(JSON.stringify(normalize(searchParameters)))
    .digest('hex');

  return `${CACHE_CONFIG.search.prefix}${generation}:${hash}`;
}