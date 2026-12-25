import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import Fastify from 'fastify';

import { ERROR_CODES } from '../src/errors/error-codes.js';
import { errorHandler } from '../src/errors/error-handler.js';

import {
  listingSearchRoutes,
} from '../src/routes/listing-search.js';

import {
  listingResultsResponseSchema,
} from '../src/schemas/listing-results.js';

import {
  listingRecommendationsResponseSchema,
} from '../src/schemas/listing-recommendations.js';

import {
  searchListingResults,
} from '../src/services/listing-results.js';

import {
  searchRecommendations,
} from '../src/services/search-recommendations.js';

import type {
  ListingRecord,
} from '../src/repositories/listing.js';

function createTestApp() {
  const app = Fastify();

  app.setErrorHandler(errorHandler);

  return app;
}

const listings: ListingRecord[] = [1, 2, 3, 4].map(
  (id) => ({
    listingId: String(id),
    sourceDealId: 'D',

    city: 'חולון',
    neighborhood: null,
    propertyType: 'דירה',

    rooms: 2,
    sizeSqm: null,
    priceNis: id * 100,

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

const filters = {
  city: 'חולון',
  propertyTypes: ['דירה'],
  maxPriceNis: 1000,
};

test('endpoints execute independently', async (t) => {
  const app = createTestApp();

  t.after(() => app.close());

  let resultsCalls = 0;
  let recommendationCalls = 0;

  await app.register(listingSearchRoutes, {
    results: async () => {
      resultsCalls++;

      return {
        dataType: 'mock_historical',
        searchId: 'search',
        matchingCount: 0,
        page: 1,
        pageSize: 20,
        listings: [],
      };
    },

    recommendations: async () => {
      recommendationCalls++;

      return {
        dataType: 'mock_historical',
        searchId: 'search',
        matchingCount: 0,
        status: 'skipped',
        recommendations: [],
        wishesApplied: false,
        notice: null,
      };
    },
  });

  const results = await app.inject({
    method: 'POST',
    url: '/results',
    payload: {},
  });

  assert.equal(results.statusCode, 200);
  assert.equal(resultsCalls, 1);
  assert.equal(recommendationCalls, 0);

  const recommendations = await app.inject({
    method: 'POST',
    url: '/recommendations',
    payload: {
      strategy: 'test',
    },
  });

  assert.equal(recommendations.statusCode, 200);
  assert.equal(resultsCalls, 1);
  assert.equal(recommendationCalls, 1);

  assert.equal(
    results.json().searchId,
    recommendations.json().searchId,
  );
});

test('endpoints reject unsupported fields', async (t) => {
  const app = createTestApp();

  t.after(() => app.close());

  let calls = 0;

  await app.register(listingSearchRoutes, {
    results: async () => {
      calls++;
      throw new Error('Should not execute');
    },

    recommendations: async () => {
      calls++;
      throw new Error('Should not execute');
    },
  });

  const cases = [
    {
      url: '/results',
      payload: { strategy: 'test' },
    },
    {
      url: '/results',
      payload: { bad: true },
    },
    {
      url: '/recommendations',
      payload: { page: 1 },
    },
    {
      url: '/recommendations',
      payload: { pageSize: 20 },
    },
    {
      url: '/recommendations',
      payload: { bad: true },
    },
  ];

  for (const { url, payload } of cases) {
    const response = await app.inject({
      method: 'POST',
      url,
      payload,
    });

    assert.equal(response.statusCode, 400);

    assert.deepEqual(response.json(), {
      error: ERROR_CODES.INVALID_REQUEST,
    });
  }

  assert.equal(calls, 0);
});

test('results paginate while recommendations use all matches', async (t) => {
  const app = createTestApp();

  t.after(() => app.close());

  const dependencies = {
    listings: {
      findMany: async () => listings,
    },
  };

  await app.register(listingSearchRoutes, {
    results: (request) =>
      searchListingResults(request, dependencies),

    recommendations: (request) =>
      searchRecommendations(request, dependencies),
  });

  const resultsResponse = await app.inject({
    method: 'POST',
    url: '/results',

    payload: {
      ...filters,
      page: 2,
      pageSize: 1,
    },
  });

  const recommendationsResponse = await app.inject({
    method: 'POST',
    url: '/recommendations',
    payload: filters,
  });

  assert.equal(resultsResponse.statusCode, 200);
  assert.equal(recommendationsResponse.statusCode, 200);

  const results = listingResultsResponseSchema.parse(
    resultsResponse.json(),
  );

  const recommendations =
    listingRecommendationsResponseSchema.parse(
      recommendationsResponse.json(),
    );

  assert.equal(results.matchingCount, 4);
  assert.equal(results.page, 2);
  assert.equal(results.pageSize, 1);
  assert.equal(results.listings.length, 1);
  assert.equal(results.listings[0]?.listingId, '2');

  assert.equal(recommendations.matchingCount, 4);

  assert.deepEqual(
    recommendations.recommendations.map(
      ({ listingId }) => listingId,
    ),
    ['1', '2', '3'],
  );

  assert.deepEqual(
    recommendations.recommendations.map(
      ({ rank }) => rank,
    ),
    [1, 2, 3],
  );

  assert.equal(
    results.searchId,
    recommendations.searchId,
  );
});

test('endpoints return 503 when search is unavailable', async (t) => {
  const app = createTestApp();

  t.after(() => app.close());

  await app.register(listingSearchRoutes, {
    results: async () => {
      throw new Error('Database unavailable');
    },

    recommendations: async () => {
      throw new Error('Database unavailable');
    },
  });

  for (const url of ['/results', '/recommendations']) {
    const response = await app.inject({
      method: 'POST',
      url,
      payload: filters,
    });

    assert.equal(response.statusCode, 503);

    assert.deepEqual(response.json(), {
      error: ERROR_CODES.SEARCH_UNAVAILABLE,
    });
  }
});

test('legacy search endpoint is not registered', async (t) => {
  const app = createTestApp();

  t.after(() => app.close());

  await app.register(listingSearchRoutes);

  const response = await app.inject({
    method: 'POST',
    url: '/search',
    payload: {},
  });

  assert.equal(response.statusCode, 404);
});