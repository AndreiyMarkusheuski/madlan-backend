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
    const routeOptions = {
      config: {
        rateLimit: RATE_LIMIT_CONFIG.search,
      },
    };

    app.post(
      '/results',
      routeOptions,
      createResultsController(options.results),
    );

    app.post(
      '/recommendations',
      routeOptions,
      createRecommendationsController(
        options.recommendations,
      ),
    );
  };