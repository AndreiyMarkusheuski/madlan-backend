import type {
  FastifyReply,
  FastifyRequest,
} from 'fastify';

import type { z } from 'zod';

import { env } from '../config/env.js';

import { AppError } from '../errors/app-error.js';
import { ERROR_CODES } from '../errors/error-codes.js';

import {
  createListingRepository,
} from '../repositories/listing.js';

import {
  listingResultsRequestSchema,
  listingResultsResponseSchema,
  type ListingResultsRequest,
  type ListingResultsResponse,
} from '../schemas/listing-results.js';

import {
  listingRecommendationsRequestSchema,
  listingRecommendationsResponseSchema,
  type ListingRecommendationsRequest,
  type ListingRecommendationsResponse,
} from '../schemas/listing-recommendations.js';

import {
  searchListingResults,
} from '../services/listing-results.js';

import {
  searchRecommendations,
} from '../services/search-recommendations.js';

import {
  createDeepSeekClient,
} from '../services/deep-seek/connection.js';

import {
  generateRecommendations,
} from '../services/deep-seek/actions.js';

type SearchHandler<TRequest, TResponse> = (
  filters: TRequest,
  request: FastifyRequest,
) => Promise<TResponse>;

export type ListingResults = SearchHandler<
  ListingResultsRequest,
  ListingResultsResponse
>;

export type ListingRecommendations = SearchHandler<
  ListingRecommendationsRequest,
  ListingRecommendationsResponse
>;

const deepSeek = createDeepSeekClient({
  key: env.deepSeekApiKey ?? '',
  model: env.deepSeekModel,
});

const defaultResults: ListingResults = (
  filters,
  request,
) => searchListingResults(filters, {
  listings: createListingRepository(
    request.server.prisma,
  ),

  cache: request.server.cache,
});

const defaultRecommendations: ListingRecommendations = (
  filters,
  request,
) => searchRecommendations(filters, {
  listings: createListingRepository(
    request.server.prisma,
  ),

  cache: request.server.cache,

  generateRecommendations: (input) =>
    generateRecommendations(deepSeek, input),
});

function createController<TRequest, TResponse>(
  requestSchema: z.ZodType<TRequest>,
  responseSchema: z.ZodType<TResponse>,
  handler: SearchHandler<TRequest, TResponse>,
) {
  return async (
    request: FastifyRequest,
    reply: FastifyReply,
  ) => {
    const parsed = requestSchema.safeParse(
      request.body,
    );

    if (!parsed.success) {
      throw new AppError(
        400,
        ERROR_CODES.INVALID_REQUEST,
      );
    }

    let result: TResponse;

    try {
      result = await handler(
        parsed.data,
        request,
      );
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      throw new AppError(
        503,
        ERROR_CODES.SEARCH_UNAVAILABLE,
        {
          cause: error,
        },
      );
    }

    return reply.send(
      responseSchema.parse(result),
    );
  };
}

export function createResultsController(
  search: ListingResults = defaultResults,
) {
  return createController(
    listingResultsRequestSchema,
    listingResultsResponseSchema,
    search,
  );
}

export function createRecommendationsController(
  search: ListingRecommendations = defaultRecommendations,
) {
  return createController(
    listingRecommendationsRequestSchema,
    listingRecommendationsResponseSchema,
    search,
  );
}