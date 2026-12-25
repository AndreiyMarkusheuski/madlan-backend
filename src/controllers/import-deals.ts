import type { FastifyReply, FastifyRequest } from 'fastify';

import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';
import { readUpload } from '../helpers/upload.js';
import { createDealRepository } from '../repositories/deal.js';
import { importDeals } from '../services/import-deals.js';
import { invalidateSearchCache } from '../services/search-cache.js';

export async function importDealsController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const file = await readUpload(request);
  const repository = createDealRepository(request.server.prisma);

  const report = await importDeals(file, async (deals) => {
    try {
      return await repository.insertMany(deals);
    } catch (error) {
      throw new AppError(503, ERROR_CODES.INSERT_FAILED, {
        cause: error,
      });
    }
  });

  if (report.error !== undefined) {
    throw new AppError(400, report.error);
  }

  if (report.inserted > 0) {
    await invalidateSearchCache(request.server.cache);
  }

  return reply.code(200).send(report);
}