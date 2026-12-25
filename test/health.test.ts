import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { createHealthService } from '../src/services/health/index.js';
import { createHealthProbes } from '../src/services/health/probes.js';

test('health service tolerates an unavailable cache', async () => {
  const check = createHealthService({
    postgres: async () => 'ready',
    redis: async () => false,
  });

  assert.deepEqual(await check(), {
    status: 'degraded',
    postgres: 'up',
    redis: 'down',
  });
});

test('health probes report database readiness and failure', async () => {
  const ready = createHealthProbes({
    postgres: {
      query: async () => ({ rows: [] }),
    },
  });

  const down = createHealthProbes({
    postgres: {
      query: async () => {
        throw new Error('database unavailable');
      },
    },
  });

  assert.equal(await ready.postgres(), 'ready');
  assert.equal(await down.postgres(), 'down');
});

test('health service reports healthy dependencies', async () => {
  const check = createHealthService({
    postgres: async () => 'ready',
    redis: async () => true,
  });

  assert.deepEqual(await check(), {
    status: 'ok',
    postgres: 'up',
    redis: 'up',
  });
});

test('health service reports unavailable database', async () => {
  const check = createHealthService({
    postgres: async () => 'down',
    redis: async () => true,
  });

  assert.deepEqual(await check(), {
    status: 'unavailable',
    postgres: 'down',
    redis: 'up',
  });
});

test('health probes do not ping Redis while reset is pending', async () => {
  let calls = 0;
  let resets = 0;

  let finishReset!: () => void;

  const resetGate = new Promise<void>((resolve) => {
    finishReset = resolve;
  });

  const probes = createHealthProbes({
    postgres: {
      query: async () => ({}),
    },
    redis: {
      ping: async () => {
        calls++;

        if (calls === 1) {
          return new Promise<string>(() => undefined);
        }

        return 'PONG';
      },
      reset: async () => {
        resets++;
        await resetGate;
      },
    },
    timeoutMs: 5,
  });

  assert.equal(await probes.redis(), false);
  assert.equal(resets, 1);

  assert.equal(await probes.redis(), false);
  assert.equal(calls, 1);

  finishReset();

  await new Promise<void>((resolve) => {
    setImmediate(resolve);
  });

  assert.equal(await probes.redis(), true);
  assert.equal(calls, 2);
});

test('health probes time out a stalled database check', async () => {
  const probes = createHealthProbes({
    postgres: {
      query: async () => new Promise(() => undefined),
    },
    timeoutMs: 5,
  });

  assert.equal(await probes.postgres(), 'down');
});

test('health probes share a stalled Redis ping and reset it once on timeout', async () => {
  let calls = 0;
  let resets = 0;

  const probes = createHealthProbes({
    postgres: {
      query: async () => ({ rows: [] }),
    },
    redis: {
      ping: async () => {
        calls++;
        return new Promise<string>(() => undefined);
      },
      reset: async () => {
        resets++;
      },
    },
    timeoutMs: 5,
  });

  assert.deepEqual(
    await Promise.all([probes.redis(), probes.redis()]),
    [false, false],
  );

  assert.equal(calls, 1);
  assert.equal(resets, 1);

  assert.equal(await probes.redis(), false);
  assert.equal(calls, 2);
  assert.equal(resets, 2);
});

test('health probes return false for absent Redis or a non-PONG response', async () => {
  const absent = createHealthProbes({
    postgres: {
      query: async () => ({}),
    },
  });

  const unexpected = createHealthProbes({
    postgres: {
      query: async () => ({}),
    },
    redis: {
      ping: async () => 'NOPE',
    },
  });

  assert.equal(await absent.redis(), false);
  assert.equal(await unexpected.redis(), false);
});