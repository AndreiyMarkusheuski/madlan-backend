import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { compareListing } from '../src/services/listing-comparison.js';
import { rankListings } from '../src/services/listing-ranking.js';

import type {
  Listing,
  HistoricalDeal,
} from '../src/types/listing-ranking.js';

function listing(
  id: string,
  priceNis: number,
  overrides: Partial<Listing> = {},
): Listing {
  return {
    listingId: id,
    sourceDealId: `D-${id}`,
    city: 'Holon',
    neighborhood: 'A',
    propertyType: 'apartment',
    rooms: 3,
    sizeSqm: 100,
    priceNis,
    description: 'example',
    ...overrides,
  };
}

function deal(
  id: string,
  overrides: Partial<HistoricalDeal> = {},
): HistoricalDeal {
  return {
    dealId: id,
    city: 'Holon',
    neighborhood: 'A',
    propertyType: 'apartment',
    rooms: 3,
    sizeSqm: 100,
    priceNis: 2_000_000,
    dealDate: new Date('2020-01-01T00:00:00Z'),
    ...overrides,
  };
}

test('exact neighborhood comparison records evidence and excludes source', () => {
  const subject = listing('A', 1_600_000);

  const history = [
    deal('D-A'),
    deal('1'),
    deal('2'),
    deal('3', {
      rooms: 3.5,
      dealDate: new Date('2022-01-01'),
    }),
    deal('4', {
      neighborhood: 'B',
    }),
  ];

  const result = compareListing(subject, history);

  assert.equal(result.level, 'neighborhood');
  assert.equal(result.roomsTolerance, 0.5);
  assert.equal(result.groupSize, 3);
  assert.equal(result.comparisonScore, 70);
  assert.equal(result.medianPricePerSqmNis, 20_000);
  assert.deepEqual(result.comparableDealIds, ['1', '2', '3']);
  assert.equal(result.fromDate, '2020-01-01');
  assert.equal(result.toDate, '2022-01-01');
  assert.equal(result.unavailableReason, null);
});

test('extended neighborhood comparison is preferred over exact city comparison', () => {
  const subject = listing('A', 1_600_000);

  const history = [
    deal('1'),
    deal('2'),
    deal('3', { rooms: 4 }),
    deal('4', { neighborhood: 'B' }),
    deal('5', { neighborhood: 'C' }),
  ];

  const result = compareListing(subject, history);

  assert.equal(result.level, 'neighborhood');
  assert.equal(result.roomsTolerance, 1);
  assert.equal(result.groupSize, 3);
  assert.deepEqual(result.comparableDealIds, ['1', '2', '3']);
});

test('exact city comparison is used when neighborhood data is insufficient', () => {
  const subject = listing('A', 1_600_000);

  const history = [
    deal('1'),
    deal('2', { neighborhood: 'B' }),
    deal('3', { neighborhood: 'C' }),
    deal('4', { neighborhood: 'D', rooms: 4 }),
  ];

  const result = compareListing(subject, history);

  assert.equal(result.level, 'city');
  assert.equal(result.roomsTolerance, 0.5);
  assert.equal(result.groupSize, 3);
  assert.deepEqual(result.comparableDealIds, ['1', '2', '3']);
});

test('extended city comparison is used as the last available level', () => {
  const subject = listing('A', 1_600_000);

  const history = [
    deal('1'),
    deal('2', {
      neighborhood: 'B',
      rooms: 2,
    }),
    deal('3', {
      neighborhood: 'C',
      rooms: 4,
    }),
    deal('4', {
      neighborhood: 'D',
      rooms: 4.5,
    }),
  ];

  const result = compareListing(subject, history);

  assert.equal(result.level, 'city');
  assert.equal(result.roomsTolerance, 1);
  assert.equal(result.groupSize, 3);
  assert.deepEqual(result.comparableDealIds, ['1', '2', '3']);
});

test('missing neighborhood allows city comparison', () => {
  const subject = listing('A', 1_600_000, {
    neighborhood: null,
  });

  const history = [
    deal('1'),
    deal('2', { neighborhood: 'B' }),
    deal('3', { neighborhood: null }),
  ];

  const result = compareListing(subject, history);

  assert.equal(result.level, 'city');
  assert.equal(result.roomsTolerance, 0.5);
  assert.equal(result.groupSize, 3);
  assert.equal(result.unavailableReason, null);
});

test('source deal is excluded at every comparison level', () => {
  const subject = listing('A', 1_600_000);

  const history = [
    deal('D-A'),
    deal('1', { neighborhood: 'B' }),
    deal('2', { neighborhood: 'C', rooms: 4 }),
  ];

  const result = compareListing(subject, history);

  assert.equal(result.level, 'unavailable');
  assert.equal(result.roomsTolerance, null);
  assert.equal(result.comparisonScore, null);
  assert.equal(result.groupSize, 2);
  assert.equal(result.unavailableReason, 'insufficient_deals');
  assert.deepEqual(result.comparableDealIds, []);
});

test('comparison excludes invalid and unrelated transactions', () => {
  const subject = listing('A', 1_600_000);

  const history = [
    deal('1'),
    deal('2', { city: 'Other' }),
    deal('3', { propertyType: 'duplex' }),
    deal('4', { rooms: 5 }),
    deal('5', { sizeSqm: null }),
    deal('6', { sizeSqm: 0 }),
    deal('7', { priceNis: 0 }),
  ];

  const result = compareListing(subject, history);

  assert.equal(result.level, 'unavailable');
  assert.equal(result.groupSize, 1);
  assert.equal(result.unavailableReason, 'insufficient_deals');
});

test('missing or invalid listing data prevents comparison', () => {
  const history = [
    deal('1'),
    deal('2'),
    deal('3'),
  ];

  const subjects = [
    listing('A', 1_600_000, { sizeSqm: null }),
    listing('B', 1_600_000, { sizeSqm: 0 }),
    listing('C', 0),
  ];

  for (const subject of subjects) {
    const result = compareListing(subject, history);

    assert.equal(result.level, 'unavailable');
    assert.equal(result.roomsTolerance, null);
    assert.equal(result.groupSize, 0);
    assert.equal(result.comparisonScore, null);
    assert.equal(result.unavailableReason, 'missing_listing_data');
  }
});

test('filtered score uses group median including subject, combines components and isolates groups', () => {
  const history = [
    deal('1'),
    deal('2'),
    deal('3'),
  ];

  const result = rankListings([
    listing('A', 1_800_000),
    listing('B', 2_200_000),
    listing('C', 500_000, { city: 'Other' }),
  ], history);

  const a = result.find((item) => item.listingId === 'A')!;
  const b = result.find((item) => item.listingId === 'B')!;
  const c = result.find((item) => item.listingId === 'C')!;

  assert.equal(a.priceScore, 60);
  assert.ok(Math.abs(a.score! - 60) < 1e-10);
  assert.ok(Math.abs(b.priceScore! - 40) < 1e-10);
  assert.equal(c.score, null);
  assert.equal(c.scoreBasis, 'unavailable');
});

test('ranking distinguishes neighborhood, city and price-only scores', () => {
  const history = [
    deal('1'),
    deal('2'),
    deal('3'),
  ];

  const a = listing('A', 1_000_000);
  const b = listing('B', 2_000_000, {
    neighborhood: 'B',
  });
  const c = listing('C', 1_500_000, {
    sizeSqm: null,
  });

  const filtered = rankListings([a, b, c], history);

  assert.equal(
    filtered.find((item) => item.listingId === 'A')!.scoreBasis,
    'combined',
  );

  assert.equal(
    filtered.find((item) => item.listingId === 'B')!.scoreBasis,
    'combined',
  );

  assert.equal(
    filtered.find((item) => item.listingId === 'C')!.scoreBasis,
    'price',
  );

  const unfiltered = rankListings(
    [a, b, c],
    history,
    { hasActiveFilters: false },
  );

  assert.equal(
    unfiltered.find((item) => item.listingId === 'A')!.scoreBasis,
    'neighborhood',
  );

  assert.equal(
    unfiltered.find((item) => item.listingId === 'B')!.scoreBasis,
    'city',
  );

  assert.equal(
    unfiltered.find((item) => item.listingId === 'C')!.scoreBasis,
    'price',
  );
});

test('city comparison provides a score without a price group', () => {
  const subject = listing('A', 1_600_000, {
    neighborhood: 'B',
  });

  const result = rankListings(
    [subject],
    [deal('1'), deal('2'), deal('3')],
  )[0];

  assert.equal(result.priceScore, null);
  assert.equal(result.comparisonScore, 70);
  assert.equal(result.score, 70);
  assert.equal(result.scoreBasis, 'city');
});

test('unavailable scores remain null and ties are ordered by listing ID', () => {
  const result = rankListings([
    listing('Z', 1_000_000, { city: 'Other' }),
    listing('Y', 1_000_000, { city: 'Elsewhere' }),
    listing('B', 2_000_000),
  ], []);

  assert.deepEqual(
    result.map((item) => item.listingId),
    ['B', 'Y', 'Z'],
  );

  assert.ok(
    result.every((item) => item.score === null),
  );
});