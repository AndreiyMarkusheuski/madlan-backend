import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import {
  searchFiltersSchema,
} from '../src/schemas/search-filters.js';

function parse(input: unknown) {
  return searchFiltersSchema.safeParse(input);
}

test('empty search applies pagination defaults', () => {
  const result = searchFiltersSchema.parse({});

  assert.equal(result.page, 1);
  assert.equal(result.pageSize, 20);
  assert.equal(result.city, undefined);
  assert.equal(result.propertyTypes, undefined);
  assert.equal(result.maxPriceNis, undefined);
});

test('filters accept exact fractional rooms and a 6+ threshold', () => {
  const result = searchFiltersSchema.parse({
    city: '  חולון  ',
    propertyTypes: ['דירה', 'פנטהאוז'],
    rooms: [2.5, 4],
    roomsAtLeast: 6,
    minPriceNis: 1_000_000,
    minSizeSqm: 40,
    maxSizeSqm: 120,
    page: 2,
    pageSize: 10,
  });

  assert.deepEqual(result.propertyTypes, [
    'דירה',
    'פנטהאוז',
  ]);

  assert.deepEqual(result.rooms, [2.5, 4]);
  assert.equal(result.roomsAtLeast, 6);
  assert.equal(result.maxPriceNis, undefined);
  assert.equal(result.city, 'חולון');
  assert.equal(result.page, 2);
  assert.equal(result.pageSize, 10);
});

test('legacy filters are rejected', () => {
  for (const input of [
    { propertyType: 'דירה' },
    { minRooms: 2 },
    { maxRooms: 4 },
    { preferences: {} },
    { priorities: {} },
    { propertyType: 'דירה', propertyTypes: ['דירה'] },
    { minRooms: 2, rooms: [2] },
    { maxRooms: 4, roomsAtLeast: 6 },
  ]) {
    assert.equal(
      parse(input).success,
      false,
      JSON.stringify(input),
    );
  }
});

test('invalid filter values are rejected', () => {
  for (const input of [
    { propertyTypes: [] },
    { propertyTypes: ['דירה', 'דירה'] },
    { propertyTypes: ['בית'] },
    { rooms: [] },
    { rooms: [2, 2] },
    { rooms: [0] },
    { rooms: [101] },
    { roomsAtLeast: 0 },
    { roomsAtLeast: 101 },
    { minPriceNis: 0 },
    { minSizeSqm: 0 },
    { page: 0 },
    { pageSize: 101 },
  ]) {
    assert.equal(
      parse(input).success,
      false,
      JSON.stringify(input),
    );
  }
});

test('ordered ranges are required', () => {
  for (const input of [
    { minPriceNis: 200, maxPriceNis: 100 },
    { minSizeSqm: 100, maxSizeSqm: 50 },
    { minFloor: 5, maxFloor: 2 },
  ]) {
    assert.equal(
      parse(input).success,
      false,
      JSON.stringify(input),
    );
  }

  assert.equal(parse({
    minPriceNis: 100,
    maxPriceNis: 200,
    minSizeSqm: 50,
    maxSizeSqm: 100,
    minFloor: 0,
    maxFloor: 5,
  }).success, true);
});

test('unknown fields are rejected', () => {
  assert.equal(parse({
    unknownFilter: true,
  }).success, false);
});

test('strategy is trimmed and empty strategy is ignored', () => {
  assert.equal(
    searchFiltersSchema.parse({
      strategy: '  Prefer parking  ',
    }).strategy,
    'Prefer parking',
  );

  assert.equal(
    searchFiltersSchema.parse({
      strategy: '   ',
    }).strategy,
    undefined,
  );
});