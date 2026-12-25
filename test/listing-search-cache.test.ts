import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { DeepSeekError } from '../src/errors/deep-seek-error.js';

import {
  listingResultsRequestSchema,
} from '../src/schemas/listing-results.js';

import {
  listingRecommendationsRequestSchema,
} from '../src/schemas/listing-recommendations.js';

import {
  searchListingResults,
} from '../src/services/listing-results.js';

import {
  searchRecommendations,
} from '../src/services/search-recommendations.js';

import {
  invalidateSearchCache,
} from '../src/services/search-cache.js';

import type {
  SearchDependencies,
} from '../src/services/listing-search.js';

import type {
  ListingRecord,
} from '../src/repositories/listing.js';

import type { Cache } from '../src/types/cache.js';

import {
  createMemoryCache,
} from './helpers/memory-cache.js';

const filters = {
  city: 'חולון',
  propertyTypes: ['דירה'],
  maxPriceNis: 2500000,
};

const resultsFilters = listingResultsRequestSchema.parse({
  ...filters,
  pageSize: 1,
});

const recommendationFilters =
  listingRecommendationsRequestSchema.parse({
    ...filters,
    strategy: 'Prefer affordable properties',
  });

const listings: ListingRecord[] = [1, 2, 3, 4].map(
  (id) => ({
    listingId: String(id),
    sourceDealId: 'D',

    city: 'חולון',
    neighborhood: null,
    propertyType: 'דירה',

    rooms: 2,
    sizeSqm: null,
    priceNis: id * 100000,

    description: 'דירה לדוגמה',

    floor: null,
    yearBuilt: null,

    hasElevator: null,
    hasParking: null,
    hasBalcony: null,
    hasSafeRoom: null,

    comparisonLevel: 'unavailable',
    comparisonRoomsTolerance: null,
    comparisonScore: null,
    medianPricePerSqmNis: null,
    comparableDealsCount: 0,

    comparisonFromDate: null,
    comparisonToDate: null,

    comparableDealIds: [],
    comparisonUnavailableReason: 'missing_listing_data',
  }),
);

function createDependencies() {
  const cache = createMemoryCache();

  const calls = {
    listings: 0,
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

    async generateRecommendations() {
      calls.ai++;

      return {
        recommendations: [
          {
            listingId: '1',
            reason: 'Lowest price',
          },
        ],

      };
    },
  };

  return {
    cache,
    calls,
    dependencies,
  };
}

test('repeated results use cache without AI calls', async () => {
  const { calls, dependencies } = createDependencies();

  const first = await searchListingResults(
    resultsFilters,
    dependencies,
  );

  const second = await searchListingResults(
    resultsFilters,
    dependencies,
  );

  assert.deepEqual(first, second);

  assert.deepEqual(calls, {
    listings: 1,
    ai: 0,
  });
});

test('pagination reuses cached ranked listings', async () => {
  const { calls, dependencies } = createDependencies();

  const first = await searchListingResults(
    resultsFilters,
    dependencies,
  );

  const second = await searchListingResults(
    {
      ...resultsFilters,
      page: 2,
    },
    dependencies,
  );

  assert.equal(first.listings[0]?.listingId, '1');
  assert.equal(second.listings[0]?.listingId, '2');

  assert.equal(first.searchId, second.searchId);

  assert.deepEqual(calls, {
    listings: 1,
    ai: 0,
  });
});

test('results and recommendations have independent caches', async () => {
  const { calls, dependencies } = createDependencies();

  const results = await searchListingResults(
    resultsFilters,
    dependencies,
  );

  assert.deepEqual(calls, {
    listings: 1,
    ai: 0,
  });

  const recommendations = await searchRecommendations(
    recommendationFilters,
    dependencies,
  );

  assert.equal(recommendations.status, 'success');
  assert.equal(recommendations.wishesApplied, true);

  assert.equal(
    results.searchId,
    recommendations.searchId,
  );

  await searchListingResults(
    resultsFilters,
    dependencies,
  );

  await searchRecommendations(
    recommendationFilters,
    dependencies,
  );

  assert.deepEqual(calls, {
    listings: 2,
    ai: 1,
  });
});

test('changed strategy invalidates only recommendation cache lookup', async () => {
  const { calls, dependencies } = createDependencies();

  await searchListingResults(
    resultsFilters,
    dependencies,
  );

  await searchRecommendations(
    recommendationFilters,
    dependencies,
  );

  await searchRecommendations(
    {
      ...recommendationFilters,
      strategy: 'Prefer properties with parking',
    },
    dependencies,
  );

  await searchListingResults(
    resultsFilters,
    dependencies,
  );

  assert.deepEqual(calls, {
    listings: 3,
    ai: 2,
  });
});

test('changed hard filters trigger a new results search', async () => {
  const { calls, dependencies } = createDependencies();

  const first = await searchListingResults(
    resultsFilters,
    dependencies,
  );

  const second = await searchListingResults(
    {
      ...resultsFilters,
      maxPriceNis: 3000000,
    },
    dependencies,
  );

  assert.notEqual(first.searchId, second.searchId);

  assert.deepEqual(calls, {
    listings: 2,
    ai: 0,
  });
});

test('concurrent identical results execute only once', async () => {
  const { calls, dependencies } = createDependencies();

  const results = await Promise.all(
    Array.from(
      { length: 10 },
      () => searchListingResults(
        resultsFilters,
        dependencies,
      ),
    ),
  );

  for (const result of results) {
    assert.deepEqual(result, results[0]);
  }

  assert.deepEqual(calls, {
    listings: 1,
    ai: 0,
  });
});

test('concurrent recommendations execute AI only once', async () => {
  const { calls, dependencies } = createDependencies();

  const results = await Promise.all(
    Array.from(
      { length: 10 },
      () => searchRecommendations(
        recommendationFilters,
        dependencies,
      ),
    ),
  );

  for (const result of results) {
    assert.deepEqual(result, results[0]);
  }

  assert.deepEqual(calls, {
    listings: 1,
    ai: 1,
  });
});

test('invalidation refreshes both independent caches', async () => {
  const {
    cache,
    calls,
    dependencies,
  } = createDependencies();

  await searchListingResults(
    resultsFilters,
    dependencies,
  );

  await searchRecommendations(
    recommendationFilters,
    dependencies,
  );

  await invalidateSearchCache(cache);

  await searchListingResults(
    resultsFilters,
    dependencies,
  );

  await searchRecommendations(
    recommendationFilters,
    dependencies,
  );

  assert.deepEqual(calls, {
    listings: 4,
    ai: 2,
  });
});

test('AI failure fallback is not cached', async () => {
  const { calls, dependencies } = createDependencies();

  dependencies.generateRecommendations = async () => {
    calls.ai++;

    throw new DeepSeekError('provider_unavailable');
  };

  const first = await searchRecommendations(
    recommendationFilters,
    dependencies,
  );

  const second = await searchRecommendations(
    recommendationFilters,
    dependencies,
  );

  assert.equal(first.status, 'fallback');
  assert.equal(second.status, 'fallback');

  assert.equal(first.wishesApplied, false);
  assert.equal(first.recommendations.length, 3);

  assert.deepEqual(calls, {
    listings: 2,
    ai: 2,
  });
});

test('recommendations without strategy are cached without AI', async () => {
  const { calls, dependencies } = createDependencies();

  const request =
    listingRecommendationsRequestSchema.parse(filters);

  const first = await searchRecommendations(
    request,
    dependencies,
  );

  const second = await searchRecommendations(
    request,
    dependencies,
  );

  assert.deepEqual(first, second);

  assert.equal(first.wishesApplied, false);
  assert.equal(first.recommendations.length, 3);

  assert.deepEqual(calls, {
    listings: 1,
    ai: 0,
  });
});

test('empty results are cached without AI calls', async () => {
  const { calls, dependencies } = createDependencies();

  dependencies.listings.findMany = async () => {
    calls.listings++;

    return [];
  };

  const first = await searchListingResults(
    resultsFilters,
    dependencies,
  );

  const second = await searchListingResults(
    resultsFilters,
    dependencies,
  );

  assert.equal(first.matchingCount, 0);
  assert.deepEqual(first, second);

  const firstRecommendations = await searchRecommendations(
    recommendationFilters,
    dependencies,
  );

  const secondRecommendations = await searchRecommendations(
    recommendationFilters,
    dependencies,
  );

  assert.equal(firstRecommendations.status, 'skipped');

  assert.deepEqual(
    firstRecommendations,
    secondRecommendations,
  );

  assert.deepEqual(calls, {
    listings: 2,
    ai: 0,
  });
});

test('search works without configured cache', async () => {
  const { calls, dependencies } = createDependencies();

  dependencies.cache = undefined;

  const results = await searchListingResults(
    resultsFilters,
    dependencies,
  );

  const recommendations = await searchRecommendations(
    recommendationFilters,
    dependencies,
  );

  assert.equal(results.matchingCount, 4);
  assert.equal(recommendations.status, 'success');

  assert.deepEqual(calls, {
    listings: 2,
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

  const results = await searchListingResults(
    resultsFilters,
    dependencies,
  );

  const recommendations = await searchRecommendations(
    recommendationFilters,
    dependencies,
  );

  assert.equal(results.matchingCount, 4);
  assert.equal(recommendations.status, 'success');

  assert.deepEqual(calls, {
    listings: 2,
    ai: 1,
  });
});