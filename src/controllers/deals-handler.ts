import type { FastifyReply, FastifyRequest } from 'fastify';
import { searchErrorSchema, searchRequestSchema, searchResponseSchema } from '../schemas/search-deals.js';
import type { createSearchDealsService } from '../services/search-deals.js';

export function dealsHandler(search: ReturnType<typeof createSearchDealsService>) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const parsed = searchRequestSchema.safeParse(request.body);
    if (!parsed.success) return reply.code(400).send(searchErrorSchema.parse({ error: 'invalid_request' }));
    return reply.send(searchResponseSchema.parse(await search(parsed.data)));
  };
}
