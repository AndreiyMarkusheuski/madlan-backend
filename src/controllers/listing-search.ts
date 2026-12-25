import type {
  FastifyReply,
  FastifyRequest,
} from 'fastify';

import { env } from '../config/env.js';

import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';

import { createDealRepository } from '../repositories/deal.js';
import { createListingRepository } from '../repositories/listing.js';

import {
  searchFiltersSchema,
  type SearchFiltersRequest,
} from '../schemas/search-filters.js';

import {
  listingSearchResponseSchema,
  type ListingSearchResponse,
} from '../schemas/listing-search.js';

import { searchListings } from '../services/listing-search.js';

import {
  createDeepSeekClient,
} from '../services/deep-seek/connection.js';

import {
  generateRecommendations,
} from '../services/deep-seek/actions.js';

export type ListingSearch = (
  filters: SearchFiltersRequest,
  request: FastifyRequest,
) => Promise<ListingSearchResponse>;

const deepSeek = createDeepSeekClient({
  key: env.deepSeekApiKey ?? '',
  model: env.deepSeekModel,
});

const defaultSearch: ListingSearch = (filters, request) => {
  const prisma = request.server.prisma;

  return searchListings(filters, {
    listings: createListingRepository(prisma),
    deals: createDealRepository(prisma),

    cache: request.server.cache,

    generateRecommendations: (input) =>
      generateRecommendations(deepSeek, input),
  });
};

export function createSearchController(
  search: ListingSearch = defaultSearch,
) {
  return async (
    request: FastifyRequest,
    reply: FastifyReply,
  ) => {
    const parsed = searchFiltersSchema.safeParse(request.body);

    if (!parsed.success) {
      throw new AppError(400, ERROR_CODES.INVALID_REQUEST);
    }

    let result: ListingSearchResponse;

    try {
      result = await search(parsed.data, request);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(503, ERROR_CODES.SEARCH_UNAVAILABLE, {
        cause: error,
      });
    }

    return reply.send(
      listingSearchResponseSchema.parse(result),
    );
  };
}

export const searchController = createSearchController();