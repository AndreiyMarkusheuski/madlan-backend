import type { FastifyPluginAsync } from 'fastify';

import { createHealthService } from '../services/health/index.js';
import { createHealthProbes } from '../services/health/probes.js';

export const healthRoutes: FastifyPluginAsync = async (app) => {
  const probes = createHealthProbes({
    postgres: {
      query: () => app.prisma.$queryRaw`SELECT 1`,
    },
    redis: app.redisProbe,
  });

  const checkHealth = createHealthService(probes);

  app.get('/health', async (_request, reply) => {
    const result = await checkHealth();

    return reply
      .code(result.status === 'unavailable' ? 503 : 200)
      .send(result);
  });
};