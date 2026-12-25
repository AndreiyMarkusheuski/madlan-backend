import type { FastifyPluginAsync } from 'fastify';

import {
  createResultsController,
  createRecommendationsController,
  type ListingResults,
  type ListingRecommendations,
} from '../controllers/listing-search.js';

import {
  RATE_LIMIT_CONFIG,
} from '../config/rate-limit.js';

interface ListingSearchRouteOptions {
  results?: ListingResults;
  recommendations?: ListingRecommendations;
}

export const listingSearchRoutes:
  FastifyPluginAsync<ListingSearchRouteOptions> =
  async (app, options) => {
    app.post(
      '/results',
      {
        config: {
          rateLimit: RATE_LIMIT_CONFIG.results,
        },
      },
      createResultsController(options.results),
    );

    app.post(
      '/recommendations',
      {
        config: {
          rateLimit: RATE_LIMIT_CONFIG.recommendations,
        },
      },
      createRecommendationsController(
        options.recommendations,
      ),
    );
  };