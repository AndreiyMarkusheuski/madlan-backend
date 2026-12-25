import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import Fastify from 'fastify';

import { rateLimitPlugin } from '../src/plugins/rate-limit.js';
import { errorHandler } from '../src/errors/error-handler.js';
import { ERROR_CODES } from '../src/errors/error-codes.js';
import { RATE_LIMIT_CONFIG } from '../src/config/rate-limit.js';

async function createTestApp() {
  const app = Fastify({ logger: false });

  app.setErrorHandler(errorHandler);

  await app.register(rateLimitPlugin);

  app.post(
    '/search',
    {
      config: {
        rateLimit: RATE_LIMIT_CONFIG.search,
      },
    },
    async () => ({ ok: true }),
  );

  app.get('/health', async () => ({ ok: true }));

  await app.ready();

  return app;
}

test('search requests exceeding limit return 429', async () => {
  const app = await createTestApp();

  try {
    for (
      let i = 0;
      i < RATE_LIMIT_CONFIG.search.max;
      i++
    ) {
      const response = await app.inject({
        method: 'POST',
        url: '/search',
      });

      assert.equal(response.statusCode, 200);
    }

    const response = await app.inject({
      method: 'POST',
      url: '/search',
    });

    assert.equal(response.statusCode, 429);

    assert.deepEqual(response.json(), {
      error: ERROR_CODES.RATE_LIMIT_EXCEEDED,
    });

    assert.ok(response.headers['retry-after']);
  } finally {
    await app.close();
  }
});

test('rate limits are independent for different IPs', async () => {
  const app = await createTestApp();

  try {
    for (
      let i = 0;
      i < RATE_LIMIT_CONFIG.search.max;
      i++
    ) {
      await app.inject({
        method: 'POST',
        url: '/search',
        remoteAddress: '192.0.2.1',
      });
    }

    const blocked = await app.inject({
      method: 'POST',
      url: '/search',
      remoteAddress: '192.0.2.1',
    });

    const allowed = await app.inject({
      method: 'POST',
      url: '/search',
      remoteAddress: '192.0.2.2',
    });

    assert.equal(blocked.statusCode, 429);
    assert.equal(allowed.statusCode, 200);
  } finally {
    await app.close();
  }
});

test('global rate limit is enforced', async () => {
  const app = await createTestApp();

  try {
    for (
      let i = 0;
      i < RATE_LIMIT_CONFIG.global.max;
      i++
    ) {
      const response = await app.inject({
        method: 'GET',
        url: '/health',
      });

      assert.equal(response.statusCode, 200);
    }

    const response = await app.inject({
      method: 'GET',
      url: '/health',
    });

    assert.equal(response.statusCode, 429);

    assert.deepEqual(response.json(), {
      error: ERROR_CODES.RATE_LIMIT_EXCEEDED,
    });
  } finally {
    await app.close();
  }
});