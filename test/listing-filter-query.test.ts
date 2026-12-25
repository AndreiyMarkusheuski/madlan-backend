import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import {
  searchFiltersSchema,
} from '../src/schemas/search-filters.js';

import {
  buildWhereClause,
} from '../src/services/listing-search.js';

test('query applies type alternatives and exact room alternatives', () => {
  const filters = searchFiltersSchema.parse({
    propertyTypes: ['דירה', 'פנטהאוז'],
    rooms: [2, 4],
    roomsAtLeast: 6,
    minPriceNis: 100,
    maxPriceNis: 200,
  });

  const where = buildWhereClause(filters);

  assert.deepEqual(where.propertyType, {
    in: ['דירה', 'פנטהאוז'],
  });

  assert.deepEqual(where.OR, [
    { rooms: { in: [2, 4] } },
    { rooms: { gte: 6 } },
  ]);

  assert.deepEqual(where.priceNis, {
    gt: 0,
    gte: 100,
    lte: 200,
  });

  assert.equal(where.city, undefined);
});

test('empty search applies no optional filters', () => {
  const filters = searchFiltersSchema.parse({});
  const where = buildWhereClause(filters);

  assert.equal(where.city, undefined);
  assert.equal(where.propertyType, undefined);
  assert.equal(where.OR, undefined);
  assert.equal(where.sizeSqm, undefined);

  assert.deepEqual(where.priceNis, {
    gt: 0,
    gte: undefined,
    lte: undefined,
  });
});

test('exact fractional rooms are supported independently', () => {
  const filters = searchFiltersSchema.parse({
    rooms: [2.5, 3.5],
  });

  assert.deepEqual(buildWhereClause(filters).OR, [
    { rooms: { in: [2.5, 3.5] } },
  ]);
});

test('minimum room threshold works independently', () => {
  const filters = searchFiltersSchema.parse({
    roomsAtLeast: 6,
  });

  assert.deepEqual(buildWhereClause(filters).OR, [
    { rooms: { gte: 6 } },
  ]);
});

test('mandatory amenity filters preserve false values', () => {
  const filters = searchFiltersSchema.parse({
    hasParking: true,
    hasElevator: false,
  });

  const where = buildWhereClause(filters);

  assert.equal(where.hasParking, true);
  assert.equal(where.hasElevator, false);
});