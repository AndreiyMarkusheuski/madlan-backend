import type { FastifyPluginAsync } from 'fastify';

import {
  createSearchController,
  type ListingSearch,
} from '../controllers/listing-search.js';

import {
  RATE_LIMIT_CONFIG,
} from '../config/rate-limit.js';

interface ListingSearchRouteOptions {
  search?: ListingSearch;
}

export const listingSearchRoutes:
  FastifyPluginAsync<ListingSearchRouteOptions> =
  async (app, options) => {
    app.post(
      '/search',
      {
        config: {
          rateLimit: RATE_LIMIT_CONFIG.search,
        },
      },
      createSearchController(options.search),
    );
  };