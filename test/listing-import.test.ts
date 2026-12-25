import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import type { Listing } from '../src/schemas/listing.js';
import { importListings } from '../src/services/import-listings.js';
import { dealCsv } from './deal-fixture.js';

function makeFile(): Buffer {
  const [header, row] = dealCsv.toString().trim().split('\n');

  const listing = `${row},MOCK-fixture-1,דירה לדוגמה`;

  return Buffer.from(
    `${header},listing_id,description\n${listing}\n${listing}\n`,
  );
}

test('import preserves source ID, collapses duplicate rows, and returns counts', async () => {
  let inserted: Listing[] = [];

  const result = await importListings(makeFile(), async (rows) => {
    inserted = rows;
    return rows.length;
  });

  if ('error' in result) {
    assert.fail('Valid fixture should produce an import report');
  }

  assert.equal(result.rawRows, 2);
  assert.equal(result.duplicateRows, 1);
  assert.equal(result.inserted, 1);
  assert.equal(result.existing, 0);
  assert.equal(inserted.length, 1);
  assert.equal(inserted[0].sourceDealId, 'fixture-1');
});

test('invalid CSV does not call persistence', async () => {
  let called = false;

  const result = await importListings(
    Buffer.from('broken\nrow'),
    async () => {
      called = true;
      return 0;
    },
  );

  assert.deepEqual(result, { error: 'invalid_csv' });
  assert.equal(called, false);
});