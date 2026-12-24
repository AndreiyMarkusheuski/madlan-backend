import Fastify, { type FastifyServerOptions } from 'fastify';
import { prismaPlugin } from './plugins/prisma.js';
import { redisPlugin } from './plugins/redis.js';
import { registerHealthRoute } from './routes/health.js';
import { registerImportRoute } from './routes/import-deals.js';

export function buildApp(options: FastifyServerOptions = {}) {
  const app = Fastify({ logger: false, ...options });
  app.register(prismaPlugin);
  app.register(redisPlugin);
  app.register(registerHealthRoute, { prefix: '/api' });
  if (process.env.ENABLE_DEAL_IMPORT === 'true') {
    app.register(registerImportRoute, { prefix: '/api/deals' });
  }
  return app;
}
