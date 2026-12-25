import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { createSingleFlight } from '../src/utils/single-flight.js';

test('concurrent operations with the same key run once', async () => {
  const run = createSingleFlight<number>();

  let calls = 0;

  const operation = async () => {
    calls++;

    return 42;
  };

  const results = await Promise.all([
    run('key', operation),
    run('key', operation),
    run('key', operation),
  ]);

  assert.equal(calls, 1);
  assert.deepEqual(results, [42, 42, 42]);
});

test('different keys execute independently', async () => {
  const run = createSingleFlight<number>();

  let calls = 0;

  const operation = async () => {
    calls++;

    return calls;
  };

  const results = await Promise.all([
    run('first', operation),
    run('second', operation),
  ]);

  assert.equal(calls, 2);
  assert.deepEqual(results, [1, 2]);
});

test('completed operation can execute again', async () => {
  const run = createSingleFlight<number>();

  let calls = 0;

  const operation = async () => ++calls;

  assert.equal(
    await run('key', operation),
    1,
  );

  assert.equal(
    await run('key', operation),
    2,
  );
});

test('failed operation is removed and can be retried', async () => {
  const run = createSingleFlight<number>();

  const operation = async () => {
    throw new Error('Operation failed');
  };

  const results = await Promise.allSettled([
    run('key', operation),
    run('key', operation),
  ]);

  assert.deepEqual(
    results.map(({ status }) => status),
    ['rejected', 'rejected'],
  );

  assert.equal(
    await run('key', async () => 42),
    42,
  );
});