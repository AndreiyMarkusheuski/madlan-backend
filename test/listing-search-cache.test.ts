import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { DeepSeekError } from '../src/errors/deep-seek-error.js';

import { searchFiltersSchema } from '../src/schemas/search-filters.js';

import {
  searchListings,
  type SearchDependencies,
} from '../src/services/listing-search.js';

import {
  invalidateSearchCache,
} from '../src/services/search-cache.js';

import type { Cache } from '../src/types/cache.js';

import { createMemoryCache } from './helpers/memory-cache.js';

const filters = searchFiltersSchema.parse({
  city: 'חולון',
  propertyType: 'דירה',
  maxPriceNis: 2500000,
  pageSize: 1,
});

const baseListing = {
  sourceDealId: 'D',
  city: 'חולון',
  neighborhood: null,
  propertyType: 'דירה',
  rooms: 2,
  sizeSqm: null,
  description: 'דירה לדוגמה',

  floor: null,
  yearBuilt: null,
  hasElevator: null,
  hasParking: null,
  hasBalcony: null,
  hasSafeRoom: null,
};

const listings = [1, 2, 3, 4].map((id) => ({
  ...baseListing,
  listingId: String(id),
  priceNis: id * 100000,
}));

function createDependencies() {
  const cache = createMemoryCache();

  const calls = {
    listings: 0,
    deals: 0,
    ai: 0,
  };

  const dependencies: SearchDependencies = {
    cache,

    listings: {
      async findMany() {
        calls.listings++;

        return listings;
      },
    },

    deals: {
      async findHistory() {
        calls.deals++;

        return [];
      },
    },

    async generateRecommendations() {
      calls.ai++;

      return {
        recommendations: [
          {
            listingId: '1',
            reason: 'Lowest price',
            advantages: ['Affordable'],
            risks: [],
          },
        ],

        summary: 'Recommended property',
        warnings: [],
      };
    },
  };

  return {
    cache,
    calls,
    dependencies,
  };
}

test('repeated search uses cached results', async () => {
  const { calls, dependencies } = createDependencies();

  const first = await searchListings(
    filters,
    dependencies,
  );

  const second = await searchListings(
    filters,
    dependencies,
  );

  assert.deepEqual(first, second);

  assert.equal(first.aiAnalysis?.status, 'success');

  assert.deepEqual(calls, {
    listings: 1,
    deals: 1,
    ai: 1,
  });
});

test('pagination reuses cached search and recommendations', async () => {
  const { calls, dependencies } = createDependencies();

  const first = await searchListings(
    filters,
    dependencies,
  );

  const second = await searchListings(
    {
      ...filters,
      page: 2,
    },
    dependencies,
  );

  assert.equal(first.listings[0]?.listingId, '1');
  assert.equal(second.listings[0]?.listingId, '2');

  assert.deepEqual(
    first.recommendations,
    second.recommendations,
  );

  assert.deepEqual(calls, {
    listings: 1,
    deals: 1,
    ai: 1,
  });
});

test('changed strategy triggers a new search', async () => {
  const { calls, dependencies } = createDependencies();

  await searchListings(filters, dependencies);

  await searchListings(
    {
      ...filters,
      strategy: 'Prefer affordable properties',
    },
    dependencies,
  );

  assert.deepEqual(calls, {
    listings: 2,
    deals: 2,
    ai: 2,
  });
});

test('changed filters trigger a new search', async () => {
  const { calls, dependencies } = createDependencies();

  await searchListings(filters, dependencies);

  await searchListings(
    {
      ...filters,
      maxPriceNis: 3000000,
    },
    dependencies,
  );

  assert.deepEqual(calls, {
    listings: 2,
    deals: 2,
    ai: 2,
  });
});

test('concurrent identical searches execute only once', async () => {
  const { calls, dependencies } = createDependencies();

  const results = await Promise.all(
    Array.from(
      { length: 10 },
      () => searchListings(filters, dependencies),
    ),
  );

  for (const result of results) {
    assert.deepEqual(result, results[0]);
  }

  assert.deepEqual(calls, {
    listings: 1,
    deals: 1,
    ai: 1,
  });
});

test('invalidation forces a new search', async () => {
  const {
    cache,
    calls,
    dependencies,
  } = createDependencies();

  await searchListings(filters, dependencies);

  await invalidateSearchCache(cache);

  await searchListings(filters, dependencies);

  assert.deepEqual(calls, {
    listings: 2,
    deals: 2,
    ai: 2,
  });
});

test('AI fallback is not cached', async () => {
  const { calls, dependencies } = createDependencies();

  dependencies.generateRecommendations = async () => {
    calls.ai++;

    throw new DeepSeekError('provider_unavailable');
  };

  const first = await searchListings(
    filters,
    dependencies,
  );

  const second = await searchListings(
    filters,
    dependencies,
  );

  assert.equal(first.aiAnalysis?.status, 'fallback');
  assert.equal(second.aiAnalysis?.status, 'fallback');

  assert.equal(first.recommendations.length, 3);

  assert.deepEqual(calls, {
    listings: 2,
    deals: 2,
    ai: 2,
  });
});

test('empty search results are cached without AI calls', async () => {
  const { calls, dependencies } = createDependencies();

  dependencies.listings.findMany = async () => {
    calls.listings++;

    return [];
  };

  const first = await searchListings(
    filters,
    dependencies,
  );

  const second = await searchListings(
    filters,
    dependencies,
  );

  assert.equal(first.matchingCount, 0);
  assert.equal(first.aiAnalysis?.status, 'skipped');

  assert.deepEqual(first, second);

  assert.deepEqual(calls, {
    listings: 1,
    deals: 1,
    ai: 0,
  });
});

test('search works without configured cache', async () => {
  const { calls, dependencies } = createDependencies();

  dependencies.cache = undefined;

  const result = await searchListings(
    filters,
    dependencies,
  );

  assert.equal(result.matchingCount, 4);
  assert.equal(result.aiAnalysis?.status, 'success');

  assert.deepEqual(calls, {
    listings: 1,
    deals: 1,
    ai: 1,
  });
});

test('search works when Redis is unavailable', async () => {
  const { calls, dependencies } = createDependencies();

  const unavailableCache: Cache = {
    async get() {
      return null;
    },

    async set() {},

    async setIfAbsent() {
      return false;
    },

    async delete() {},
  };

  dependencies.cache = unavailableCache;

  const result = await searchListings(
    filters,
    dependencies,
  );

  assert.equal(result.matchingCount, 4);
  assert.equal(result.aiAnalysis?.status, 'success');

  assert.deepEqual(calls, {
    listings: 1,
    deals: 1,
    ai: 1,
  });
});