import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import type { Prisma } from '@prisma/client';

import { rebuildBenchmarks } from '../src/services/rebuild-benchmarks.js';
import { compareListing } from '../src/services/listing-comparison.js';

import type {
  Listing,
  HistoricalDeal,
} from '../src/types/listing-ranking.js';

type BenchmarkDatabase = Parameters<
  typeof rebuildBenchmarks
>[0];

function createListing(
  listingId: string,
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
    priceNis: 2_000_000,
    description: 'Example listing',
    ...overrides,
  };
}

function createDeal(
  dealId: string,
  overrides: Partial<HistoricalDeal> = {},
): HistoricalDeal {
  return {
    dealId,
    city: 'חולון',
    neighborhood: 'A',
    propertyType: 'דירה',
    rooms: 3,
    sizeSqm: 100,
    priceNis: 2_200_000,
    dealDate: new Date('2025-01-01'),
    ...overrides,
  };
}

function createDatabase(
  listings: Listing[],
  deals: HistoricalDeal[],
) {
  const updates: Prisma.ListingUpdateArgs[] = [];

  const calls = {
    listings: 0,
    deals: 0,
  };

  const database = {
    listing: {
      findMany: async () => {
        calls.listings += 1;
        return listings;
      },

      update: async (
        args: Prisma.ListingUpdateArgs,
      ) => {
        updates.push(args);
      },
    },

    deal: {
      findMany: async () => {
        calls.deals += 1;
        return deals;
      },
    },
  } as unknown as BenchmarkDatabase;

  return {
    database,
    updates,
    calls,
  };
}

test('grouped benchmarks match full history comparisons', async () => {
  const listings = [
    createListing('L1'),
    createListing('L2', {
      neighborhood: 'B',
    }),
    createListing('L3', {
      neighborhood: null,
    }),
    createListing('L4', {
      sizeSqm: null,
    }),
  ];

  const deals = [
    createDeal('D1'),
    createDeal('D2', {
      priceNis: 2_400_000,
    }),
    createDeal('D3', {
      priceNis: 2_600_000,
    }),
    createDeal('D4', {
      neighborhood: 'B',
    }),
    createDeal('D5', {
      city: 'תל אביב',
    }),
    createDeal('D6', {
      propertyType: 'דופלקס',
    }),
    createDeal('D7', {
      rooms: 5,
    }),
    createDeal('source-L1'),
    createDeal('D8', {
      neighborhood: null,
    }),
  ];

  const {
    database,
    updates,
    calls,
  } = createDatabase(listings, deals);

  await rebuildBenchmarks(database);

  assert.equal(calls.listings, 1);
  assert.equal(calls.deals, 1);
  assert.equal(updates.length, listings.length);

  for (const listing of listings) {
    const expected = compareListing(listing, deals);

    const update = updates.find(
      ({ where }) =>
        where.listingId === listing.listingId,
    );

    assert.ok(update);

    assert.deepEqual(update.data, {
      comparisonLevel: expected.level,
      comparisonRoomsTolerance: expected.roomsTolerance,
      comparisonScore: expected.comparisonScore,
      medianPricePerSqmNis: expected.medianPricePerSqmNis,
      comparableDealsCount: expected.groupSize,

      comparisonFromDate: expected.fromDate
        ? new Date(expected.fromDate)
        : null,

      comparisonToDate: expected.toDate
        ? new Date(expected.toDate)
        : null,

      comparableDealIds: expected.comparableDealIds,
      comparisonUnavailableReason: expected.unavailableReason,
    });
  }

  assert.equal(updates[0].data.comparisonLevel, 'neighborhood');
  assert.equal(updates[1].data.comparisonLevel, 'city');
  assert.equal(updates[2].data.comparisonLevel, 'city');
  assert.equal(updates[3].data.comparisonLevel, 'unavailable');
});

test('extended city comparison persists level and room tolerance', async () => {
  const { database, updates } = createDatabase(
    [createListing('L1')],
    [
      createDeal('D1'),
      createDeal('D2', {
        neighborhood: 'B',
        rooms: 4,
      }),
      createDeal('D3', {
        neighborhood: 'C',
        rooms: 2,
      }),
    ],
  );

  await rebuildBenchmarks(database);

  assert.equal(updates.length, 1);

  const { data } = updates[0];

  assert.equal(data.comparisonLevel, 'city');
  assert.equal(data.comparisonRoomsTolerance, 1);
  assert.equal(data.comparableDealsCount, 3);
  assert.deepEqual(data.comparableDealIds, ['D1', 'D2', 'D3']);
  assert.equal(data.comparisonUnavailableReason, null);
});

test('empty listings skip historical deal loading', async () => {
  const {
    database,
    updates,
    calls,
  } = createDatabase([], [
    createDeal('D1'),
  ]);

  await rebuildBenchmarks(database);

  assert.equal(calls.listings, 1);
  assert.equal(calls.deals, 0);
  assert.equal(updates.length, 0);
});

test('missing history clears unavailable benchmark fields', async () => {
  const {
    database,
    updates,
  } = createDatabase([
    createListing('L1'),
  ], []);

  await rebuildBenchmarks(database);

  assert.equal(updates.length, 1);

  assert.deepEqual(updates[0].data, {
    comparisonLevel: 'unavailable',
    comparisonRoomsTolerance: null,
    comparisonScore: null,
    medianPricePerSqmNis: null,
    comparableDealsCount: 0,
    comparisonFromDate: null,
    comparisonToDate: null,
    comparableDealIds: [],
    comparisonUnavailableReason: 'insufficient_deals',
  });
});