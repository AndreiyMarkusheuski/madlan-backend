import type { FastifyInstance } from 'fastify';
import type { HealthResult } from '../services/health.js';

export function registerHealthRoute(app: FastifyInstance, check: () => Promise<HealthResult>) {
  app.get('/api/health', async (_request, reply) => {
    const result = await check();
    return reply.code(result.status === 'unavailable' ? 503 : 200).send(result);
  });
}
