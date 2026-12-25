import type {
  FastifyError,
  FastifyRequest,
  FastifyReply,
} from 'fastify';

import { AppError } from './app-error.js';
import { ERROR_CODES } from './error-codes.js';

export function errorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (error instanceof AppError) {
    if (error.statusCode >= 500) {
      request.log.error({ err: error });
    }

    return reply.code(error.statusCode).send({
      error: error.errorCode,
    });
  }

  const statusCode = error.statusCode ?? 500;

  if (statusCode === 429) {
    return reply.code(429).send({
      error: ERROR_CODES.RATE_LIMIT_EXCEEDED,
    });
  }

  if (statusCode >= 400 && statusCode < 500) {
    return reply.code(statusCode).send({
      error: error.code ?? ERROR_CODES.BAD_REQUEST,
    });
  }

  request.log.error({ err: error });

  return reply.code(500).send({
    error: ERROR_CODES.INTERNAL_SERVER_ERROR,
  });
}