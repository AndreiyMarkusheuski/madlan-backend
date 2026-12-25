import fp from 'fastify-plugin';
import rateLimit from '@fastify/rate-limit';

import {
  RATE_LIMIT_CONFIG,
} from '../config/rate-limit.js';

export const rateLimitPlugin = fp(
  async (app) => {
    await app.register(rateLimit, {
      global: true,
      ...RATE_LIMIT_CONFIG.global,
    });
  },
  {
    name: 'rate-limit',
  },
);