import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { buildApp } from '../src/app.js';
import { createHealthService } from '../src/services/health.js';

test('health reports healthy dependencies', async () => {
  const app = buildApp({
    postgres: { query: async () => ({ rows: [{ '?column?': 1 }] }) },
    redis: { ping: async () => 'PONG' },
  });
  const response = await app.inject({ method: 'GET', url: '/api/health' });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: 'ok', postgres: 'up', redis: 'up' });
  await app.close();
});

test('health degrades when Redis is unavailable', async () => {
  const app = buildApp({
    postgres: { query: async () => ({ rows: [{}] }) },
    redis: { ping: async () => { throw new Error('private connection detail'); } },
  });
  const response = await app.inject({ method: 'GET', url: '/api/health' });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: 'degraded', postgres: 'up', redis: 'down' });
  assert.equal(response.body.includes('private connection detail'), false);
  await app.close();
});

test('health is unavailable when PostgreSQL is down', async () => {
  const app = buildApp({
    postgres: { query: async () => { throw new Error('private connection detail'); } },
    redis: { ping: async () => 'PONG' },
  });
  const response = await app.inject({ method: 'GET', url: '/api/health' });
  assert.equal(response.statusCode, 503);
  assert.deepEqual(response.json(), { status: 'unavailable', postgres: 'down', redis: 'up' });
  assert.equal(response.body.includes('private connection detail'), false);
  await app.close();
});

test('health is unavailable when PostgreSQL check times out', async () => {
  const app = buildApp({
    postgres: { query: async () => new Promise(() => undefined) },
    timeoutMs: 5,
  });
  const response = await app.inject({ method: 'GET', url: '/api/health' });
  assert.equal(response.statusCode, 503);
  assert.deepEqual(response.json(), { status: 'unavailable', postgres: 'down', redis: 'down' });
  await app.close();
});

test('health treats a non-PONG Redis response as unavailable', async () => {
  const app = buildApp({
    postgres: { query: async () => ({ rows: [{}] }) },
    redis: { ping: async () => 'NOPE' },
  });
  const response = await app.inject({ method: 'GET', url: '/api/health' });
  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.json(), { status: 'degraded', postgres: 'up', redis: 'down' });
  await app.close();
});

test('concurrent checks share one stalled ping and release it on timeout', async () => {
  let calls = 0;
  let resets = 0;
  const redis = {
    ping: async () => { calls++; return new Promise<string>(() => {}); },
    reset: () => { resets++; },
  };
  const app = buildApp({ postgres: { query: async () => ({ rows: [{}] }) }, redis, timeoutMs: 30 });
  const results = await Promise.all([app.inject('/api/health'), app.inject('/api/health')]);
  assert.deepEqual(results.map(r => r.json().status), ['degraded', 'degraded']);
  assert.equal(calls, 1);
  assert.equal(resets, 1);
  await app.close();
});

test('an empty Deal table is ready for the first upload', async () => {
  const app = buildApp({ postgres: { query: async () => ({ rows: [] }) }, redis: { ping: async () => 'PONG' } });
  const result = await app.inject('/api/health');
  assert.equal(result.statusCode, 200);
  assert.equal(result.json().postgres, 'up');
  await app.close();
});

test('health service tolerates an unavailable cache', async () => {
  const check = createHealthService({ postgres: async () => 'ready', redis: async () => false });
  assert.deepEqual(await check(), { status: 'degraded', postgres: 'up', redis: 'down' });
});
