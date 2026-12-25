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
    '/results',
    {
      config: {
        rateLimit: RATE_LIMIT_CONFIG.results,
      },
    },
    async () => ({ ok: true }),
  );

  app.post(
    '/recommendations',
    {
      config: {
        rateLimit: RATE_LIMIT_CONFIG.recommendations,
      },
    },
    async () => ({ ok: true }),
  );

  app.get('/health', async () => ({ ok: true }));

  await app.ready();

  return app;
}

type SearchEndpoint = 'results' | 'recommendations';

async function exhaustLimit(
  app: Awaited<ReturnType<typeof createTestApp>>,
  endpoint: SearchEndpoint,
  remoteAddress = '192.0.2.1',
) {
  const { max } = RATE_LIMIT_CONFIG[endpoint];

  for (let i = 0; i < max; i++) {
    const response = await app.inject({
      method: 'POST',
      url: `/${endpoint}`,
      remoteAddress,
    });

    assert.equal(response.statusCode, 200);
  }
}

test('rate limit configuration matches expected limits', () => {
  assert.equal(RATE_LIMIT_CONFIG.global.max, 100);
  assert.equal(RATE_LIMIT_CONFIG.results.max, 120);
  assert.equal(RATE_LIMIT_CONFIG.recommendations.max, 30);
});

for (const endpoint of [
  'results',
  'recommendations',
] as const) {
  test(`${endpoint} requests exceeding limit return 429`, async () => {
    const app = await createTestApp();

    try {
      await exhaustLimit(app, endpoint);

      const response = await app.inject({
        method: 'POST',
        url: `/${endpoint}`,
        remoteAddress: '192.0.2.1',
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

  test(`${endpoint} rate limits are independent for different IPs`, async () => {
    const app = await createTestApp();

    try {
      await exhaustLimit(
        app,
        endpoint,
        '192.0.2.1',
      );

      const blocked = await app.inject({
        method: 'POST',
        url: `/${endpoint}`,
        remoteAddress: '192.0.2.1',
      });

      const allowed = await app.inject({
        method: 'POST',
        url: `/${endpoint}`,
        remoteAddress: '192.0.2.2',
      });

      assert.equal(blocked.statusCode, 429);
      assert.equal(allowed.statusCode, 200);
    } finally {
      await app.close();
    }
  });
}

test('results limit does not affect recommendations', async () => {
  const app = await createTestApp();

  try {
    await exhaustLimit(app, 'results');

    const blocked = await app.inject({
      method: 'POST',
      url: '/results',
      remoteAddress: '192.0.2.1',
    });

    const allowed = await app.inject({
      method: 'POST',
      url: '/recommendations',
      remoteAddress: '192.0.2.1',
    });

    assert.equal(blocked.statusCode, 429);
    assert.equal(allowed.statusCode, 200);
  } finally {
    await app.close();
  }
});

test('recommendations limit does not affect results', async () => {
  const app = await createTestApp();

  try {
    await exhaustLimit(app, 'recommendations');

    const blocked = await app.inject({
      method: 'POST',
      url: '/recommendations',
      remoteAddress: '192.0.2.1',
    });

    const allowed = await app.inject({
      method: 'POST',
      url: '/results',
      remoteAddress: '192.0.2.1',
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