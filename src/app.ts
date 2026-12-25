import Fastify, {
  type FastifyServerOptions,
} from 'fastify';

import { rateLimitPlugin } from './plugins/rate-limit.js';
import { prismaPlugin } from './plugins/prisma.js';
import { redisPlugin } from './plugins/redis.js';

import { apiRoutes } from './routes/index.js';

export function buildApp(
  options: FastifyServerOptions = {},
) {
  const app = Fastify({
    logger: true,
    ...options,
  });

  app.register(rateLimitPlugin);
  app.register(prismaPlugin);
  app.register(redisPlugin);

  app.register(apiRoutes, { prefix: '/api' });

  return app;
}