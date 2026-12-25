import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { rankListings } from '../src/services/listing-ranking.js';

const listing = (
  id: string,
  priceNis: number,
  neighborhood: string | null = 'A',
) => ({
  listingId: id,
  sourceDealId: `D-${id}`,
  city: 'חולון',
  neighborhood,
  propertyType: 'דירה',
  rooms: 3,
  sizeSqm: 100,
  priceNis,
  description: 'דירה לדוגמה',
});

const deal = (
  id: string,
  priceNis: number,
  neighborhood: string | null = 'A',
) => ({
  dealId: id,
  city: 'חולון',
  neighborhood,
  propertyType: 'דירה',
  rooms: 3,
  sizeSqm: 100,
  priceNis,
  dealDate: new Date('2020-01-01T00:00:00Z'),
});

test('ranking excludes source, prefers neighborhood, computes median and full-score formula', () => {
  const deals = [
    deal('D-A', 1),
    ...[1, 2, 3, 4, 5].map((id) =>
      deal(`N${id}`, 2_000_000),
    ),
    ...[1, 2, 3, 4, 5].map((id) =>
      deal(`C${id}`, 5_000_000, 'B'),
    ),
  ];

  const result = rankListings(
    [
      listing('A', 1_600_000),
      listing('B', 2_000_000),
    ],
    deals,
  );

  assert.equal(result[0].listingId, 'A');
  assert.equal(result[0].priceScore, 100);
  assert.equal(result[0].comparisonScore, 70);
  assert.equal(result[0].score, 91);

  assert.equal(result[0].comparison.level, 'neighborhood');
  assert.equal(result[0].comparison.groupSize, 5);

  assert(
    !result[0].comparison.comparableDealIds.includes('D-A'),
  );
});

test('city fallback and unavailable history use neutral 50 without excluding listing', () => {
  const city = [1, 2, 3, 4, 5].map((id) =>
    deal(`X${id}`, 2_000_000, 'B'),
  );

  const cityResult = rankListings(
    [listing('A', 2_000_000)],
    city,
  );

  assert.equal(cityResult[0].comparison.level, 'city');

  const result = rankListings(
    [listing('A', 2_000_000)],
    city.slice(0, 4),
  )[0];

  assert.equal(result.comparison.level, 'unavailable');
  assert.equal(result.comparisonScore, 50);
  assert.equal(result.score, 85);
});

test('ties sort by stable id and zero prices are excluded', () => {
  const result = rankListings(
    [
      listing('B', 100),
      listing('A', 100),
      listing('zero', 0),
    ],
    [],
  );

  assert.deepEqual(
    result.map(({ listingId }) => listingId),
    ['A', 'B'],
  );
});

test('preferences improve ranking without excluding listings', () => {
  const listings = [
    {
      ...listing('A', 100),
      hasParking: false,
    },
    {
      ...listing('B', 100),
      hasParking: true,
    },
  ];

  const result = rankListings(listings, [], {
    preferences: {
      hasParking: true,
    },
  });

  assert.equal(result.length, 2);
  assert.equal(result[0].listingId, 'B');
  assert.equal(result[0].preferenceScore, 100);
  assert.equal(result[1].preferenceScore, 0);
});

test('preference score reflects partial matches', () => {
  const result = rankListings(
    [
      {
        ...listing('A', 100),
        hasParking: true,
        hasBalcony: false,
      },
    ],
    [],
    {
      preferences: {
        hasParking: true,
        hasBalcony: true,
      },
    },
  );

  assert.equal(result[0].preferenceScore, 50);
});

test('unknown amenities do not satisfy preferences', () => {
  const result = rankListings(
    [
      {
        ...listing('A', 100),
        hasParking: null,
      },
    ],
    [],
    {
      preferences: {
        hasParking: false,
      },
    },
  );

  assert.equal(result[0].preferenceScore, 0);
});

test('priorities can change recommendation order', () => {
  const listings = [
    {
      ...listing('A', 1_000_000),
      sizeSqm: 40,
    },
    {
      ...listing('B', 1_500_000),
      sizeSqm: 100,
    },
  ];

  const deals = [1, 2, 3, 4, 5].map((id) =>
    deal(`H-${id}`, 2_000_000),
  );

  const priceFocused = rankListings(
    listings,
    deals,
    {
      priorities: {
        price: 'high',
        marketDiscount: 'low',
      },
    },
  );

  const marketFocused = rankListings(
    listings,
    deals,
    {
      priorities: {
        price: 'low',
        marketDiscount: 'high',
      },
    },
  );

  assert.equal(priceFocused[0].listingId, 'A');
  assert.equal(marketFocused[0].listingId, 'B');
});

test('empty personalization preserves default ranking', () => {
  const listings = [
    listing('A', 100),
    listing('B', 200),
  ];

  const standard = rankListings(listings, []);

  const personalized = rankListings(
    listings,
    [],
    {
      preferences: {},
      priorities: {},
    },
  );

  assert.deepEqual(personalized, standard);
});