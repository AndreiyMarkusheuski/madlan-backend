import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import Fastify from 'fastify';

import { AppError } from '../src/errors/app-error.js';
import { UploadError } from '../src/errors/upload-error.js';
import { ERROR_CODES } from '../src/errors/error-codes.js';
import { errorHandler } from '../src/errors/error-handler.js';

test('error handler preserves application errors', async (t) => {
  const app = Fastify();

  t.after(() => app.close());

  app.setErrorHandler(errorHandler);

  app.get('/search', async () => {
    throw new AppError(503, ERROR_CODES.SEARCH_UNAVAILABLE);
  });

  app.get('/upload', async () => {
    throw new UploadError(413, ERROR_CODES.FILE_TOO_LARGE);
  });

  app.get('/import', async () => {
    throw new UploadError(503, ERROR_CODES.INSERT_FAILED);
  });

  const cases = [
    ['/search', 503, ERROR_CODES.SEARCH_UNAVAILABLE],
    ['/upload', 413, ERROR_CODES.FILE_TOO_LARGE],
    ['/import', 503, ERROR_CODES.INSERT_FAILED],
  ] as const;

  for (const [url, statusCode, error] of cases) {
    const response = await app.inject({ url });

    assert.equal(response.statusCode, statusCode);
    assert.deepEqual(response.json(), { error });
  }
});

test('error handler hides unexpected error details', async (t) => {
  const app = Fastify();

  t.after(() => app.close());

  app.setErrorHandler(errorHandler);

  app.get('/failure', async () => {
    throw new Error('Sensitive internal details');
  });

  const response = await app.inject({
    url: '/failure',
  });

  assert.equal(response.statusCode, 500);

  assert.deepEqual(response.json(), {
    error: ERROR_CODES.INTERNAL_SERVER_ERROR,
  });
});

test('error handler preserves Fastify client errors', async (t) => {
  const app = Fastify();

  t.after(() => app.close());

  app.setErrorHandler(errorHandler);

  app.post('/json', async () => ({ ok: true }));

  const response = await app.inject({
    method: 'POST',
    url: '/json',
    headers: {
      'content-type': 'application/json',
    },
    payload: '{invalid',
  });

  assert.equal(response.statusCode, 400);
  assert.equal(typeof response.json().error, 'string');
});