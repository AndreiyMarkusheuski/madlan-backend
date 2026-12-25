import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { z } from 'zod';

import { CACHE_CONFIG } from '../src/config/cache.js';

import {
  buildSearchCacheKey,
} from '../src/helpers/search-cache-key.js';

import {
  searchFiltersSchema,
} from '../src/schemas/search-filters.js';

import {
  getSearchGeneration,
  invalidateSearchCache,
  readSearchCache,
  writeSearchCache,
} from '../src/services/search-cache.js';

import {
  createMemoryCache,
} from './helpers/memory-cache.js';

const filters = searchFiltersSchema.parse({
  city: 'חולון',
  propertyTypes: ['דירה'],
  maxPriceNis: 2500000,
});

const cachedValueSchema = z.strictObject({
  matchingCount: z.number().int().nonnegative(),
  listings: z.array(z.string()),
});

const emptyResult: z.infer<typeof cachedValueSchema> = {
  matchingCount: 0,
  listings: [],
};

test('cache key ignores pagination', () => {
  const first = buildSearchCacheKey(
    'results',
    filters,
    'generation',
  );

  const second = buildSearchCacheKey(
    'results',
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
    'results',
    filters,
    'generation',
  );

  const second = buildSearchCacheKey(
    'results',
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
    'recommendations',
    filters,
    'generation',
  );

  const second = buildSearchCacheKey(
    'recommendations',
    {
      ...filters,
      strategy: 'Prefer properties with parking',
    },
    'generation',
  );

  assert.notEqual(first, second);
});

test('results and recommendations have different cache keys', () => {
  const first = buildSearchCacheKey(
    'results',
    filters,
    'generation',
  );

  const second = buildSearchCacheKey(
    'recommendations',
    filters,
    'generation',
  );

  assert.notEqual(first, second);
});

test('cache key is independent of filter property order', () => {
  const first = buildSearchCacheKey(
    'results',
    {
      strategy: undefined,
      page: 1,
      pageSize: 20,
      minPriceNis: 100,
      maxPriceNis: 200,
    },
    'generation',
  );

  const second = buildSearchCacheKey(
    'results',
    {
      maxPriceNis: 200,
      minPriceNis: 100,
      pageSize: 20,
      page: 1,
      strategy: undefined,
    },
    'generation',
  );

  assert.equal(first, second);
});

test('cache key ignores property type and room selection order', () => {
  const first = buildSearchCacheKey(
    'results',
    {
      ...filters,
      propertyTypes: ['דירה', 'דופלקס'],
      rooms: [2, 3, 4],
    },
    'generation',
  );

  const second = buildSearchCacheKey(
    'results',
    {
      ...filters,
      propertyTypes: ['דופלקס', 'דירה'],
      rooms: [4, 2, 3],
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

  const oldKey = buildSearchCacheKey(
    'results',
    filters,
    before,
  );

  await writeSearchCache(
    cache,
    oldKey,
    emptyResult,
  );

  await invalidateSearchCache(cache);

  const after = await getSearchGeneration(cache);

  assert.ok(after);
  assert.notEqual(before, after);

  const newKey = buildSearchCacheKey(
    'results',
    filters,
    after,
  );

  assert.notEqual(oldKey, newKey);

  assert.equal(
    await readSearchCache(
      cache,
      newKey,
      cachedValueSchema,
    ),
    null,
  );

  assert.deepEqual(
    await readSearchCache(
      cache,
      oldKey,
      cachedValueSchema,
    ),
    emptyResult,
  );
});

test('cached result expires after configured TTL', async () => {
  let now = 0;

  const cache = createMemoryCache(() => now);

  await writeSearchCache(
    cache,
    'search',
    emptyResult,
  );

  assert.deepEqual(
    await readSearchCache(
      cache,
      'search',
      cachedValueSchema,
    ),
    emptyResult,
  );

  now += CACHE_CONFIG.search.ttlSeconds * 1000;

  assert.equal(
    await readSearchCache(
      cache,
      'search',
      cachedValueSchema,
    ),
    null,
  );
});

test('expired generation is recreated', async () => {
  let now = 0;

  const cache = createMemoryCache(() => now);

  const before = await getSearchGeneration(cache);

  now += CACHE_CONFIG.search.generationTtlSeconds * 1000;

  const after = await getSearchGeneration(cache);

  assert.ok(before);
  assert.ok(after);
  assert.notEqual(before, after);
});

test('invalid JSON is ignored', async () => {
  const cache = createMemoryCache();

  await cache.set('search', '{invalid', 60);

  assert.equal(
    await readSearchCache(
      cache,
      'search',
      cachedValueSchema,
    ),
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
    await readSearchCache(
      cache,
      'search',
      cachedValueSchema,
    ),
    null,
  );
});

test('generation is unavailable without cache', async () => {
  assert.equal(
    await getSearchGeneration(),
    null,
  );
});