import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { CACHE_CONFIG } from '../src/config/cache.js';

import { buildSearchCacheKey } from '../src/helpers/search-cache-key.js';

import type { CachedSearch } from '../src/schemas/listing-search.js';
import { searchFiltersSchema } from '../src/schemas/search-filters.js';

import {
  getSearchGeneration,
  invalidateSearchCache,
  readSearchCache,
  writeSearchCache,
} from '../src/services/search-cache.js';

import { createMemoryCache } from './helpers/memory-cache.js';

const filters = searchFiltersSchema.parse({
  city: 'חולון',
  propertyType: 'דירה',
  maxPriceNis: 2500000,
});

const emptyResult: CachedSearch = {
  dataType: 'mock_historical',
  matchingCount: 0,
  listings: [],
  recommendations: [],
  aiAnalysis: {
    status: 'skipped',
    analysis: null,
  },
};

test('cache key ignores pagination', () => {
  const first = buildSearchCacheKey(
    filters,
    'generation',
  );

  const second = buildSearchCacheKey(
    {
      ...filters,
      page: 5,
      pageSize: 10,
    },
    'generation',
  );

  assert.equal(first, second);
});

test('cache key changes when filters change', () => {
  const first = buildSearchCacheKey(
    filters,
    'generation',
  );

  const second = buildSearchCacheKey(
    {
      ...filters,
      maxPriceNis: 3000000,
    },
    'generation',
  );

  assert.notEqual(first, second);
});

test('cache key changes when strategy changes', () => {
  const first = buildSearchCacheKey(
    filters,
    'generation',
  );

  const second = buildSearchCacheKey(
    {
      ...filters,
      strategy: 'Prefer properties with parking',
    },
    'generation',
  );

  assert.notEqual(first, second);
});

test('cache key ignores object property order', () => {
  const first = buildSearchCacheKey(
    {
      ...filters,
      priorities: {
        price: 'high',
        amenities: 'low',
      },
    },
    'generation',
  );

  const second = buildSearchCacheKey(
    {
      ...filters,
      priorities: {
        amenities: 'low',
        price: 'high',
      },
    },
    'generation',
  );

  assert.equal(first, second);
});

test('generation is initialized only once', async () => {
  const cache = createMemoryCache();

  const generations = await Promise.all(
    Array.from(
      { length: 10 },
      () => getSearchGeneration(cache),
    ),
  );

  assert.ok(generations[0]);

  assert.equal(
    new Set(generations).size,
    1,
  );
});

test('invalidation changes the generation and cache key', async () => {
  const cache = createMemoryCache();

  const before = await getSearchGeneration(cache);

  assert.ok(before);

  const oldKey = buildSearchCacheKey(filters, before);

  await writeSearchCache(cache, oldKey, emptyResult);
  await invalidateSearchCache(cache);

  const after = await getSearchGeneration(cache);

  assert.ok(after);
  assert.notEqual(before, after);

  const newKey = buildSearchCacheKey(filters, after);

  assert.notEqual(oldKey, newKey);

  assert.equal(
    await readSearchCache(cache, newKey),
    null,
  );

  assert.deepEqual(
    await readSearchCache(cache, oldKey),
    emptyResult,
  );
});

test('cached result expires after configured TTL', async () => {
  let now = 0;

  const cache = createMemoryCache(() => now);

  await writeSearchCache(cache, 'search', emptyResult);

  assert.deepEqual(
    await readSearchCache(cache, 'search'),
    emptyResult,
  );

  now += CACHE_CONFIG.search.ttlSeconds * 1000;

  assert.equal(
    await readSearchCache(cache, 'search'),
    null,
  );
});

test('expired generation is recreated', async () => {
  let now = 0;

  const cache = createMemoryCache(() => now);

  const before = await getSearchGeneration(cache);

  now +=
    CACHE_CONFIG.search.generationTtlSeconds * 1000;

  const after = await getSearchGeneration(cache);

  assert.ok(before);
  assert.ok(after);
  assert.notEqual(before, after);
});

test('invalid JSON is ignored', async () => {
  const cache = createMemoryCache();

  await cache.set('search', '{invalid', 60);

  assert.equal(
    await readSearchCache(cache, 'search'),
    null,
  );
});

test('invalid cached schema is ignored', async () => {
  const cache = createMemoryCache();

  await cache.set(
    'search',
    JSON.stringify({ invalid: true }),
    60,
  );

  assert.equal(
    await readSearchCache(cache, 'search'),
    null,
  );
});

test('AI fallback is not cached', async () => {
  const cache = createMemoryCache();

  await writeSearchCache(cache, 'search', {
    ...emptyResult,
    aiAnalysis: {
      status: 'fallback',
      analysis: null,
    },
  });

  assert.equal(
    await cache.get('search'),
    null,
  );
});

test('generation is unavailable without cache', async () => {
  assert.equal(
    await getSearchGeneration(),
    null,
  );
});