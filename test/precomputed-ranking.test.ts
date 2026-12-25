import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { compareListing } from '../src/services/listing-comparison.js';
import { rankListings, rankListingsWithBenchmarks } from '../src/services/listing-ranking.js';

const listing = (listingId: string, priceNis: number, neighborhood: string | null) => ({
  listingId, sourceDealId: `source-${listingId}`, city: 'Holon', neighborhood,
  propertyType: 'apartment', rooms: 3, sizeSqm: 100, priceNis, description: 'Synthetic',
});
const listings = [listing('A', 1800000, 'A'), listing('B', 2200000, null)];
const deals = [1, 2, 3].map((id) => ({ dealId: String(id), city: 'Holon', neighborhood: 'A',
  propertyType: 'apartment', rooms: 3, sizeSqm: 100, priceNis: 2000000,
  dealDate: new Date('2020-01-01T00:00:00Z') }));
const benchmarks = new Map(listings.map((item) => [item.listingId, compareListing(item, deals)]));

test('precomputed benchmarks produce the same scores and order including unavailable comparisons', () => {
  for (const hasActiveFilters of [true, false]) {
    assert.deepEqual(rankListingsWithBenchmarks(listings, benchmarks, { hasActiveFilters }),
      rankListings(listings, deals, { hasActiveFilters }));
  }
});

test('missing stored benchmark fails explicitly', () => {
  assert.throws(() => rankListingsWithBenchmarks(listings, new Map()), /benchmark/i);
});
