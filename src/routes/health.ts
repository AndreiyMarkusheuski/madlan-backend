import type { FastifyInstance } from 'fastify';
import { createHealthService } from '../services/health.js';
import { createHealthProbes } from '../services/health-probes.js';

export async function registerHealthRoute(app: FastifyInstance) {
  const check = createHealthService(createHealthProbes({
    postgres: { query: () => app.prisma.deal.findFirst({ select: { id: true } }) },
    redis: app.redisProbe,
  }));
  app.get('/health', async (_request, reply) => {
    const result = await check();
    return reply.code(result.status === 'unavailable' ? 503 : 200).send(result);
  });
}
