import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { DeepSeekError } from '../src/errors/deep-seek-error.js';

import {
  createDeepSeekClient,
} from '../src/services/deep-seek/connection.js';

import {
  smokeCheck,
  generateRecommendations,
} from '../src/services/deep-seek/actions.js';

import {
  RECOMMENDATION_CONFIG,
} from '../src/config/recommendations.js';

import type {
  RecommendationInput,
} from '../src/types/recommendation.js';

function providerBody(
  content: unknown,
  finishReason = 'stop',
) {
  return {
    choices: [
      {
        finish_reason: finishReason,
        message: {
          content: JSON.stringify(content),
        },
      },
    ],
  };
}

function mockClient(
  body: unknown = providerBody({ ok: true }),
  status = 200,
) {
  return createDeepSeekClient({
    key: 'dummy-key',
    model: 'deepseek-flash',
    request: async () =>
      new Response(JSON.stringify(body), { status }),
  });
}

test('valid smoke response is accepted', async () => {
  assert.deepEqual(await smokeCheck(mockClient()), {
    status: 'ok',
  });
});

test('provider request uses expected configuration', async () => {
  const client = createDeepSeekClient({
    key: 'dummy-key',
    model: 'deepseek-flash',

    request: async (url, init) => {
      assert.equal(
        url,
        'https://api.deepseek.com/chat/completions',
      );

      assert.equal(init.method, 'POST');
      assert.equal(init.redirect, 'error');

      const headers = new Headers(init.headers);

      assert.equal(
        headers.get('Authorization'),
        'Bearer dummy-key',
      );

      const body = JSON.parse(String(init.body));

      assert.equal(body.model, 'deepseek-flash');
      assert.equal(body.max_tokens, 64);
      assert.equal(body.stream, false);

      assert.deepEqual(body.response_format, {
        type: 'json_object',
      });

      return new Response(
        JSON.stringify(providerBody({ ok: true })),
      );
    },
  });

  await smokeCheck(client);
});

test('missing API key prevents provider request', async () => {
  let calls = 0;

  const client = createDeepSeekClient({
    key: '',
    model: 'deepseek-flash',
    request: async () => {
      calls++;
      throw new Error('Unexpected request');
    },
  });

  await assert.rejects(
    () => smokeCheck(client),
    { code: 'missing_api_key' },
  );

  assert.equal(calls, 0);
});

test('provider HTTP errors are classified', async () => {
  const cases = [
    [400, 'provider_error'],
    [401, 'provider_unauthorized'],
    [402, 'provider_insufficient_balance'],
    [403, 'provider_unauthorized'],
    [429, 'provider_rate_limit'],
    [500, 'provider_unavailable'],
    [503, 'provider_unavailable'],
  ] as const;

  for (const [status, code] of cases) {
    await assert.rejects(
      () => smokeCheck(mockClient({}, status)),
      { code },
    );
  }
});

test('network failures are handled without retries', async () => {
  let calls = 0;

  const client = createDeepSeekClient({
    key: 'dummy-key',
    model: 'deepseek-flash',

    request: async () => {
      calls++;
      throw new Error('Network unavailable');
    },
  });

  await assert.rejects(
    () => smokeCheck(client),
    { code: 'provider_unavailable' },
  );

  assert.equal(calls, 1);
});

test('provider timeout is classified', async () => {
  const client = createDeepSeekClient({
    key: 'dummy-key',
    model: 'deepseek-flash',
    timeoutMs: 5,

    request: async (_url, init) => {
      await new Promise<void>((_, reject) => {
        init.signal?.addEventListener(
          'abort',
          () => reject(init.signal?.reason),
          { once: true },
        );

        // Keep the event loop alive for the timeout.
        setTimeout(() => reject(new Error('Timeout')), 30);
      });

      throw new Error('Unexpected response');
    },
  });

  await assert.rejects(
    () => smokeCheck(client),
    { code: 'provider_timeout' },
  );
});

test('invalid provider response is rejected', async () => {
  await assert.rejects(
    () => smokeCheck(mockClient({ choices: [] })),
    { code: 'invalid_response' },
  );
});

test('invalid model JSON is rejected', async () => {
  const client = mockClient({
    choices: [
      {
        finish_reason: 'stop',
        message: { content: 'not valid JSON' },
      },
    ],
  });

  await assert.rejects(
    () => smokeCheck(client),
    { code: 'invalid_response' },
  );
});

test('invalid model output is rejected', async () => {
  await assert.rejects(
    () => smokeCheck(mockClient(providerBody({ ok: false }))),
    DeepSeekError,
  );
});

test('truncated model response is rejected', async () => {
  await assert.rejects(
    () => smokeCheck(
      mockClient(providerBody({ ok: true }, 'length')),
    ),
    { code: 'incomplete_response' },
  );
});

const validInput: RecommendationInput = {
  dataType: 'mock_historical',

  filters: {
    city: 'חולון',
    propertyType: 'דירה',
    maxPriceNis: 3000000,
  },

  strategy: null,
  matchingCount: 1,

  candidates: [
    {
      listingId: 'listing-1',
      city: 'חולון',
      neighborhood: null,
      propertyType: 'דירה',
      rooms: 3,
      sizeSqm: 80,
      floor: 3,
      yearBuilt: 2015,

      hasElevator: true,
      hasParking: true,
      hasBalcony: false,
      hasSafeRoom: true,

      priceNis: 2000000,
      pricePerSqmNis: 25000,

      marketComparison: {
        level: 'city',
        comparableCount: 15,
        medianPricePerSqmNis: 28000,
        deviationPercent: -10.71,
        fromDate: '2023-01-01',
        toDate: '2025-01-01',
      },

      scores: {
        price: 90,
        comparison: 60,
        preferences: null,
        overall: 81,
      },
    },
  ],
};

const validRecommendation = {
  recommendations: [
    {
      listingId: 'listing-1',
      reason: 'Attractive price relative to historical deals',
      advantages: ['Parking', 'Elevator'],
      risks: ['Historical data may not reflect current prices'],
    },
  ],

  summary: 'The property offers competitive historical value.',
  warnings: [],
};

test('valid recommendation response is accepted', async () => {
  const client = mockClient(
    providerBody(validRecommendation),
  );

  const result = await generateRecommendations(
    client,
    validInput,
  );

  assert.deepEqual(result, validRecommendation);
});

test('default recommendations require one provider request', async () => {
  let calls = 0;

  const client = createDeepSeekClient({
    key: 'dummy-key',
    model: 'deepseek-flash',

    request: async (_url, init) => {
      calls++;

      const body = JSON.parse(String(init.body));
      const input = JSON.parse(body.messages[1].content);

      assert.equal(input.strategy, null);
      assert.equal(input.candidates.length, 1);

      return new Response(
        JSON.stringify(providerBody(validRecommendation)),
      );
    },
  });

  await generateRecommendations(client, validInput);

  assert.equal(calls, 1);
});

test('personalized recommendations require one provider request', async () => {
  let calls = 0;

  const strategy = 'Prefer parking and higher floors';

  const client = createDeepSeekClient({
    key: 'dummy-key',
    model: 'deepseek-flash',

    request: async (_url, init) => {
      calls++;

      const body = JSON.parse(String(init.body));
      const input = JSON.parse(body.messages[1].content);

      assert.equal(input.strategy, strategy);
      assert.deepEqual(input.filters, validInput.filters);
      assert.deepEqual(input.candidates, validInput.candidates);

      return new Response(
        JSON.stringify(providerBody(validRecommendation)),
      );
    },
  });

  await generateRecommendations(client, {
    ...validInput,
    strategy,
  });

  assert.equal(calls, 1);
});

test('unknown listing IDs are rejected', async () => {
  const client = mockClient(providerBody({
    ...validRecommendation,

    recommendations: [
      {
        ...validRecommendation.recommendations[0],
        listingId: 'invented-listing',
      },
    ],
  }));

  await assert.rejects(
    () => generateRecommendations(client, validInput),
    { code: 'invalid_response' },
  );
});

test('duplicate recommendations are rejected', async () => {
  const recommendation =
    validRecommendation.recommendations[0];

  const client = mockClient(providerBody({
    ...validRecommendation,
    recommendations: [
      recommendation,
      recommendation,
    ],
  }));

  await assert.rejects(
    () => generateRecommendations(client, validInput),
    { code: 'invalid_response' },
  );
});

test('unknown AI-generated fields are rejected', async () => {
  const client = mockClient(providerBody({
    ...validRecommendation,
    predictedAnnualReturn: 15,
  }));

  await assert.rejects(
    () => generateRecommendations(client, validInput),
    { code: 'invalid_response' },
  );
});

test('empty candidates prevent provider request', async () => {
  let calls = 0;

  const client = createDeepSeekClient({
    key: 'dummy-key',
    model: 'deepseek-flash',

    request: async () => {
      calls++;
      throw new Error('Unexpected request');
    },
  });

  await assert.rejects(
    () => generateRecommendations(client, {
      ...validInput,
      matchingCount: 0,
      candidates: [],
    }),
    RangeError,
  );

  assert.equal(calls, 0);
});

test('candidate limit is enforced before provider request', async () => {
  let calls = 0;

  const client = createDeepSeekClient({
    key: 'dummy-key',
    model: 'deepseek-flash',

    request: async () => {
      calls++;
      throw new Error('Unexpected request');
    },
  });

  const candidates = Array.from(
    { length: RECOMMENDATION_CONFIG.maxCandidates + 1 },
    (_, index) => ({
      ...validInput.candidates[0]!,
      listingId: `listing-${index}`,
    }),
  );

  await assert.rejects(
    () => generateRecommendations(client, {
      ...validInput,
      matchingCount: candidates.length,
      candidates,
    }),
    RangeError,
  );

  assert.equal(calls, 0);
});