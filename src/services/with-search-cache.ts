import type { z } from 'zod';

import type { Cache } from '../types/cache.js';

import type {
  SearchFiltersRequest,
} from '../schemas/search-filters.js';

import {
  buildSearchCacheKey,
  type SearchCacheScope,
} from '../helpers/search-cache-key.js';

import {
  createSingleFlight,
} from '../utils/single-flight.js';

import {
  getSearchGeneration,
  readSearchCache,
  writeSearchCache,
} from './search-cache.js';

interface SearchCacheOptions<T> {
  scope: SearchCacheScope;
  filters: SearchFiltersRequest;
  cache?: Cache;
  schema: z.ZodType<T>;
  execute: () => Promise<T>;
  shouldCache?: (result: T) => boolean;
}

export function createCachedSearch<T>() {
  const singleFlight = createSingleFlight<T>();

  return async function withSearchCache({
    scope,
    filters,
    cache,
    schema,
    execute,
    shouldCache = () => true,
  }: SearchCacheOptions<T>): Promise<T> {
    if (!cache) {
      return execute();
    }

    const generation = await getSearchGeneration(cache)
      .catch(() => null);

    if (generation === null) {
      return execute();
    }

    const key = buildSearchCacheKey(
      scope,
      filters,
      generation,
    );

    return singleFlight(key, async () => {
      const cached = await readSearchCache(
        cache,
        key,
        schema,
      ).catch(() => null);

      if (cached !== null) {
        return cached;
      }

      const result = await execute();

      if (shouldCache(result)) {
        await writeSearchCache(
          cache,
          key,
          result,
        ).catch(() => undefined);
      }

      return result;
    });
  };
}