import type {
  FastifyReply,
  FastifyRequest,
} from 'fastify';

import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';

import { readUpload } from './read-upload.js';

import { createListingRepository } from '../repositories/listing.js';

import { importListings } from '../services/import-listings.js';
import { importWithBenchmarks } from '../services/import-with-benchmarks.js';
import { invalidateSearchCache } from '../services/search-cache.js';

export async function importListingsController(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  const file = await readUpload(request);

  const report = await importListings(file, async (listings) => {
    try {
      return await importWithBenchmarks(
        request.server.prisma,
        (transaction) => {
          const repository = createListingRepository(transaction);

          return repository.insertMany(listings);
        },
      );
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