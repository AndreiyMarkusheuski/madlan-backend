import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import {
  rankListings,
} from '../src/services/listing-ranking.js';

import type {
  Listing,
  HistoricalDeal,
} from '../src/types/listing-ranking.js';

function createListing(
  listingId: string,
  priceNis: number,
  overrides: Partial<Listing> = {},
): Listing {
  return {
    listingId,
    sourceDealId: `source-${listingId}`,
    city: 'חולון',
    neighborhood: 'A',
    propertyType: 'דירה',
    rooms: 3,
    sizeSqm: 100,
    priceNis,
    description: 'Example listing',
    ...overrides,
  };
}

function createDeal(
  dealId: string,
  priceNis: number,
): HistoricalDeal {
  return {
    dealId,
    city: 'חולון',
    neighborhood: 'A',
    propertyType: 'דירה',
    rooms: 3,
    sizeSqm: 100,
    priceNis,
    dealDate: new Date('2025-01-01'),
  };
}

const deals = [
  createDeal('D1', 1_800_000),
  createDeal('D2', 2_000_000),
  createDeal('D3', 2_200_000),
];

test('lower priced comparable listings rank higher', () => {
  const ranked = rankListings([
    createListing('expensive', 2_400_000),
    createListing('cheap', 1_600_000),
  ], deals);

  assert.equal(ranked[0].listingId, 'cheap');
  assert.equal(ranked[1].listingId, 'expensive');

  assert.ok(
    ranked[0].score! > ranked[1].score!,
  );
});

test('combined score uses price and comparison weights', () => {
  const ranked = rankListings([
    createListing('A', 1_600_000),
    createListing('B', 2_400_000),
  ], deals, {
    hasActiveFilters: true,
  });

  for (const listing of ranked) {
    assert.equal(listing.scoreBasis, 'combined');

    assert.ok(listing.priceScore !== null);
    assert.ok(listing.comparisonScore !== null);
    assert.ok(listing.score !== null);

    const expected =
      listing.priceScore * 0.7 +
      listing.comparisonScore * 0.3;

    assert.ok(
      Math.abs(listing.score - expected) < 0.01,
    );
  }
});

test('unfiltered search prioritizes historical comparison', () => {
  const ranked = rankListings([
    createListing('A', 1_600_000),
    createListing('B', 2_400_000),
  ], deals, {
    hasActiveFilters: false,
  });

  for (const listing of ranked) {
    assert.equal(
      listing.scoreBasis,
      'neighborhood',
    );

    assert.equal(
      listing.score,
      listing.comparisonScore,
    );
  }
});

test('price score is used when historical comparison is unavailable', () => {
  const ranked = rankListings([
    createListing('A', 1_600_000),
    createListing('B', 2_400_000),
  ], []);

  for (const listing of ranked) {
    assert.equal(listing.scoreBasis, 'price');
    assert.equal(listing.comparisonScore, null);
    assert.equal(listing.score, listing.priceScore);
  }
});

test('historical comparison is used when price score is unavailable', () => {
  const [listing] = rankListings([
    createListing('A', 1_600_000),
  ], deals);

  assert.equal(listing.priceScore, null);
  assert.equal(listing.scoreBasis, 'neighborhood');

  assert.equal(
    listing.score,
    listing.comparisonScore,
  );
});

test('unavailable scores remain null', () => {
  const [listing] = rankListings([
    createListing('A', 1_600_000),
  ], []);

  assert.equal(listing.priceScore, null);
  assert.equal(listing.comparisonScore, null);
  assert.equal(listing.score, null);
  assert.equal(listing.scoreBasis, 'unavailable');
});

test('amenities do not modify deterministic ranking scores', () => {
  const ranked = rankListings([
    createListing('A', 2_000_000, {
      hasParking: true,
      hasElevator: true,
    }),
    createListing('B', 2_000_000, {
      hasParking: false,
      hasElevator: false,
    }),
  ], deals);

  assert.equal(
    ranked[0].score,
    ranked[1].score,
  );
});

test('equal scores are ordered deterministically by listing ID', () => {
  const ranked = rankListings([
    createListing('B', 2_000_000),
    createListing('A', 2_000_000),
  ], deals);

  assert.deepEqual(
    ranked.map(({ listingId }) => listingId),
    ['A', 'B'],
  );
});

test('all available scores remain within the supported range', () => {
  const ranked = rankListings([
    createListing('A', 100_000),
    createListing('B', 20_000_000),
  ], deals);

  for (const listing of ranked) {
    for (const score of [
      listing.priceScore,
      listing.comparisonScore,
      listing.score,
    ]) {
      if (score !== null) {
        assert.ok(score >= 0);
        assert.ok(score <= 100);
      }
    }
  }
});

test('empty input returns an empty result', () => {
  assert.deepEqual(
    rankListings([], deals),
    [],
  );
});