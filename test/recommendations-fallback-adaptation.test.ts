import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import {
  resolveRecommendations,
} from '../src/services/listing-recommendations.js';

import {
  searchFiltersSchema,
} from '../src/schemas/search-filters.js';

import type {
  RankedListing,
} from '../src/types/listing-ranking.js';

const listing = (
  id: string,
  score: number | null,
): RankedListing => ({
  listingId: id,
  sourceDealId: `source-${id}`,

  city: 'חולון',
  neighborhood: null,
  propertyType: 'דירה',

  rooms: 2,
  sizeSqm: 50,
  priceNis: 100,
  description: 'test',

  priceScore: score,
  comparisonScore: null,
  score,

  scoreBasis:
    score === null ? 'unavailable' : 'price',

  comparison: {
    level: 'unavailable',
    roomsTolerance: null,
    groupSize: 0,
    medianPricePerSqmNis: null,
    fromDate: null,
    toDate: null,
    comparableDealIds: [],
    unavailableReason: 'missing_listing_data',
  },
});

test('default recommendations include only scored listings with ranks and reasons', async () => {
  const result = await resolveRecommendations(
    [
      listing('one', 60),
      listing('two', 40),
      listing('unknown', null),
    ],
    searchFiltersSchema.parse({}),
  );

  assert.deepEqual(
    result.recommendations.map((item) => item.listingId),
    ['one', 'two'],
  );

  assert.deepEqual(
    result.reasons.map((item) => [
      item.listingId,
      item.rank,
    ]),
    [
      ['one', 1],
      ['two', 2],
    ],
  );

  assert.ok(
    result.reasons.every(
      (item) => item.reason.trim().length > 0,
    ),
  );

  assert.equal(result.aiAnalysis.status, 'default');
});

test('recommendations skip unscored listings without calling AI', async () => {
  let calls = 0;

  const result = await resolveRecommendations(
    [listing('unknown', null)],
    searchFiltersSchema.parse({
      strategy: 'Prefer parking',
    }),
    async () => {
      calls++;
      throw new Error('Unexpected AI request');
    },
  );

  assert.deepEqual(result.recommendations, []);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.aiAnalysis.status, 'skipped');
  assert.equal(calls, 0);
});

test('default recommendations do not call AI and return at most three listings', async () => {
  let calls = 0;

  const result = await resolveRecommendations(
    [
      listing('one', 90),
      listing('two', 80),
      listing('three', 70),
      listing('four', 60),
    ],
    searchFiltersSchema.parse({}),
    async () => {
      calls++;
      throw new Error('Unexpected AI request');
    },
  );

  assert.equal(calls, 0);
  assert.equal(result.aiAnalysis.status, 'default');

  assert.deepEqual(
    result.recommendations.map((item) => item.listingId),
    ['one', 'two', 'three'],
  );
});

test('personalized recommendations preserve AI order and backend scores', async () => {
  let calls = 0;

  const strategy = 'Prefer parking';

  const result = await resolveRecommendations(
    [
      listing('one', 90),
      listing('two', 70),
      listing('unknown', null),
    ],
    searchFiltersSchema.parse({ strategy }),
    async (input) => {
      calls++;

      assert.equal(input.strategy, strategy);
      assert.equal(input.matchingCount, 3);

      assert.deepEqual(
        input.candidates.map((item) => item.listingId),
        ['one', 'two'],
      );

      return {
        recommendations: [
          {
            listingId: 'two',
            reason: 'מתאים להעדפות המשתמש.',
          },
          {
            listingId: 'one',
            reason: 'מחיר אטרקטיבי.',
          },
        ],
      };
    },
  );

  assert.equal(calls, 1);
  assert.equal(result.aiAnalysis.status, 'success');

  assert.deepEqual(
    result.recommendations.map((item) => [
      item.listingId,
      item.score,
    ]),
    [
      ['two', 70],
      ['one', 90],
    ],
  );

  assert.deepEqual(
    result.reasons.map((item) => [
      item.listingId,
      item.rank,
    ]),
    [
      ['two', 1],
      ['one', 2],
    ],
  );
});

test('AI failure returns deterministic fallback recommendations', async () => {
  let calls = 0;

  const result = await resolveRecommendations(
    [
      listing('one', 90),
      listing('two', 70),
    ],
    searchFiltersSchema.parse({
      strategy: 'Prefer parking',
    }),
    async () => {
      calls++;
      throw new Error('AI unavailable');
    },
  );

  assert.equal(calls, 1);
  assert.equal(result.aiAnalysis.status, 'fallback');

  assert.deepEqual(
    result.recommendations.map((item) => item.listingId),
    ['one', 'two'],
  );
});

test('missing AI generator returns fallback when strategy is provided', async () => {
  const result = await resolveRecommendations(
    [listing('one', 90)],
    searchFiltersSchema.parse({
      strategy: 'Prefer parking',
    }),
  );

  assert.equal(result.aiAnalysis.status, 'fallback');
  assert.equal(result.recommendations.length, 1);
});

test('unknown AI listing ID triggers fallback', async () => {
  const result = await resolveRecommendations(
    [listing('one', 90)],
    searchFiltersSchema.parse({
      strategy: 'Prefer parking',
    }),
    async () => ({
      recommendations: [
        {
          listingId: 'invented',
          reason: 'Invalid recommendation',
        },
      ],
    }),
  );

  assert.equal(result.aiAnalysis.status, 'fallback');

  assert.deepEqual(
    result.recommendations.map((item) => item.listingId),
    ['one'],
  );
});

test('duplicate AI listing IDs trigger fallback', async () => {
  const result = await resolveRecommendations(
    [
      listing('one', 90),
      listing('two', 70),
    ],
    searchFiltersSchema.parse({
      strategy: 'Prefer parking',
    }),
    async () => ({
      recommendations: [
        {
          listingId: 'one',
          reason: 'First recommendation',
        },
        {
          listingId: 'one',
          reason: 'Duplicate recommendation',
        },
      ],
    }),
  );

  assert.equal(result.aiAnalysis.status, 'fallback');

  assert.deepEqual(
    result.recommendations.map((item) => item.listingId),
    ['one', 'two'],
  );
});