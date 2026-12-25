import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { listingSchema } from '../src/schemas/listing-search.js';
import { toRecommendationCandidate } from '../src/helpers/recommendation-candidate.js';
import { rankListings } from '../src/services/listing-ranking.js';

const listing = {
  listingId: 'A',
  sourceDealId: 'D-A',
  city: 'Holon',
  neighborhood: null,
  propertyType: 'apartment',
  rooms: 3,
  sizeSqm: null,
  priceNis: 100,
  description: 'Example description',
};

const ranked = rankListings([listing], [])[0];

const available = {
  ...ranked,
  neighborhood: 'A',
  sizeSqm: 100,
  comparisonScore: 50,
  score: 50,
  scoreBasis: 'neighborhood' as const,

  comparison: {
    level: 'neighborhood' as const,
    roomsTolerance: 0.5 as const,
    groupSize: 3,
    medianPricePerSqmNis: 100,
    fromDate: '2020-01-01',
    toDate: '2020-01-01',
    comparableDealIds: ['a', 'b', 'c'],
    unavailableReason: null,
  },
};

test('listing contract accepts unavailable scores and rejects inconsistent score bases', () => {
  assert.equal(listingSchema.safeParse(ranked).success, true);

  assert.equal(listingSchema.safeParse({
    ...ranked,
    scoreBasis: 'price',
  }).success, false);

  assert.equal(listingSchema.safeParse({
    ...ranked,
    score: 50,
  }).success, false);

  assert.equal(listingSchema.safeParse({
    ...ranked,
    comparison: {
      ...ranked.comparison,
      level: 'city',
    },
  }).success, false);

  assert.equal(listingSchema.safeParse({
    ...ranked,
    comparison: {
      ...ranked.comparison,
      unavailableReason: null,
    },
  }).success, false);
});

test('AI candidate carries description, nullable scores and comparison reason', () => {
  const candidate = toRecommendationCandidate(ranked);

  assert.equal(candidate.description, 'Example description');
  assert.equal(candidate.scores.overall, null);
  assert.equal(candidate.scores.basis, 'unavailable');
  assert.equal(candidate.marketComparison.level, 'unavailable');
  assert.equal(candidate.marketComparison.roomsTolerance, null);
  assert.equal(
    candidate.marketComparison.unavailableReason,
    'missing_listing_data',
  );
});

test('AI candidate carries city comparison scope and extended tolerance', () => {
  const candidate = toRecommendationCandidate({
    ...available,
    scoreBasis: 'city',
    comparison: {
      ...available.comparison,
      level: 'city',
      roomsTolerance: 1,
    },
  });

  assert.equal(candidate.marketComparison.level, 'city');
  assert.equal(candidate.marketComparison.roomsTolerance, 1);
  assert.equal(candidate.marketComparison.comparableCount, 3);
  assert.equal(candidate.scores.basis, 'city');
});

test('comparison evidence and unavailable reason agree with listing data', () => {
  const valid = {
    ...ranked,
    neighborhood: 'A',
    sizeSqm: 100,
    comparison: {
      ...ranked.comparison,
      unavailableReason: 'insufficient_deals',
      groupSize: 2,
    },
  };

  assert.equal(listingSchema.safeParse(valid).success, true);

  assert.equal(listingSchema.safeParse({
    ...valid,
    comparison: {
      ...valid.comparison,
      groupSize: 3,
    },
  }).success, false);

  assert.equal(listingSchema.safeParse({
    ...valid,
    comparison: {
      ...valid.comparison,
      unavailableReason: 'missing_listing_data',
    },
  }).success, false);
});

test('comparison contract accepts all four supported levels', () => {
  for (const level of ['neighborhood', 'city'] as const) {
    for (const roomsTolerance of [0.5, 1] as const) {
      assert.equal(listingSchema.safeParse({
        ...available,
        scoreBasis: level,
        comparison: {
          ...available.comparison,
          level,
          roomsTolerance,
        },
      }).success, true);
    }
  }
});

test('city comparison allows missing neighborhood', () => {
  assert.equal(listingSchema.safeParse({
    ...available,
    neighborhood: null,
    scoreBasis: 'city',
    comparison: {
      ...available.comparison,
      level: 'city',
    },
  }).success, true);
});

test('neighborhood comparison requires neighborhood', () => {
  assert.equal(listingSchema.safeParse({
    ...available,
    neighborhood: null,
  }).success, false);
});

test('comparison rejects unsupported or missing room tolerance', () => {
  for (const roomsTolerance of [null, 0, 0.75, 2]) {
    assert.equal(listingSchema.safeParse({
      ...available,
      comparison: {
        ...available.comparison,
        roomsTolerance,
      },
    }).success, false);
  }

  assert.equal(listingSchema.safeParse({
    ...ranked,
    comparison: {
      ...ranked.comparison,
      roomsTolerance: 1,
    },
  }).success, false);
});

test('comparison rejects duplicate and source deal IDs', () => {
  for (const comparableDealIds of [
    ['a', 'a', 'b'],
    ['D-A', 'b', 'c'],
  ]) {
    assert.equal(listingSchema.safeParse({
      ...available,
      comparison: {
        ...available.comparison,
        comparableDealIds,
      },
    }).success, false);
  }
});

test('comparison rejects inconsistent score basis', () => {
  assert.equal(listingSchema.safeParse({
    ...available,
    scoreBasis: 'city',
  }).success, false);

  assert.equal(listingSchema.safeParse({
    ...available,
    scoreBasis: 'price',
  }).success, false);
});