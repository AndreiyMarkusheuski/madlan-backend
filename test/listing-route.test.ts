import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import Fastify from 'fastify';

import { ERROR_CODES } from '../src/errors/error-codes.js';
import { errorHandler } from '../src/errors/error-handler.js';
import { listingSearchRoutes } from '../src/routes/listing-search.js';
import { listingSearchResponseSchema } from '../src/schemas/listing-search.js';
import { searchListings } from '../src/services/listing-search.js';

function createTestApp() {
  const app = Fastify();

  app.setErrorHandler(errorHandler);

  return app;
}

test('search rejects unknown fields before database access', async (t) => {
  const app = createTestApp();

  t.after(() => app.close());

  let searchCalls = 0;

  await app.register(listingSearchRoutes, {
    search: async () => {
      searchCalls++;
      throw new Error('Search should not be called');
    },
  });

  const response = await app.inject({
    method: 'POST',
    url: '/search',
    payload: {
      city: 'חולון',
      propertyType: 'דירה',
      maxPriceNis: 2500000,
      bad: true,
    },
  });

  assert.equal(response.statusCode, 400);

  assert.deepEqual(response.json(), {
    error: ERROR_CODES.INVALID_REQUEST,
  });

  assert.equal(searchCalls, 0);
});

test('search paginates results but ranks top three across all matches', async (t) => {
  const app = createTestApp();

  t.after(() => app.close());

  const base = {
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
    ...base,
    listingId: String(id),
    priceNis: id * 100,
  }));

  await app.register(listingSearchRoutes, {
    search: (filters) =>
      searchListings(filters, {
        listings: {
          findMany: async () => listings,
        },
        deals: {
          findHistory: async () => [],
        },
      }),
  });

  const response = await app.inject({
    method: 'POST',
    url: '/search',
    payload: {
      city: 'חולון',
      propertyType: 'דירה',
      maxPriceNis: 1000,
      page: 2,
      pageSize: 1,
    },
  });

  assert.equal(response.statusCode, 200);

  const body = listingSearchResponseSchema.parse(
    response.json(),
  );

  assert.equal(body.dataType, 'mock_historical');
  assert.equal(body.matchingCount, 4);
  assert.equal(body.page, 2);
  assert.equal(body.pageSize, 1);

  assert.deepEqual(
    body.recommendations.map(({ listingId }) => listingId),
    ['1', '2', '3'],
  );

  assert.equal(body.listings.length, 1);
  assert.equal(body.listings[0].listingId, '2');
});

test('search returns 503 when the search service is unavailable', async (t) => {
  const app = createTestApp();

  t.after(() => app.close());

  await app.register(listingSearchRoutes, {
    search: async () => {
      throw new Error('Database unavailable');
    },
  });

  const response = await app.inject({
    method: 'POST',
    url: '/search',
    payload: {
      city: 'חולון',
      propertyType: 'דירה',
      maxPriceNis: 1000,
    },
  });

  assert.equal(response.statusCode, 503);

  assert.deepEqual(response.json(), {
    error: ERROR_CODES.SEARCH_UNAVAILABLE,
  });
});