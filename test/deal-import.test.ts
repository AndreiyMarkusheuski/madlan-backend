import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { importDeals } from '../src/services/import-deals.js';
import { dealCsv } from './deal-fixture.js';

const headerOnly = Buffer.from(dealCsv.toString().split('\n', 1)[0] + '\n');

test('import service reports inserted and existing counts from the injected operation', async () => {
  const batches: number[] = [];
  const insert = async (deals: { dealId: string }[]) => {
    batches.push(deals.length);
    return batches.length === 1 ? 1 : 0;
  };

  const first = await importDeals(dealCsv, insert);
  const repeat = await importDeals(dealCsv, insert);
  if ('error' in first || 'error' in repeat) assert.fail('valid fixture should produce an import report');
  assert.equal(first.inserted, 1);
  assert.equal(first.existing, 0);
  assert.equal(repeat.inserted, 0);
  assert.equal(repeat.existing, 1);
  assert.deepEqual(batches, [1, 1]);
});

test('import service rejects malformed and empty CSV without calling insert', async () => {
  let calls = 0;
  const insert = async () => { calls++; return 0; };
  assert.deepEqual(await importDeals(Buffer.from('not,csv'), insert), { error: 'invalid_csv' });
  assert.deepEqual(await importDeals(headerOnly, insert), { error: 'empty_csv' });
  assert.equal(calls, 0);
});
