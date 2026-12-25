import type { FastifyPluginAsync } from 'fastify';

import { env } from '../config/env.js';
import { errorHandler } from '../errors/error-handler.js';

import { healthRoutes } from './health.js';
import { dealImportRoutes } from './import-deals.js';
import { listingImportRoutes } from './import-listings.js';
import { listingSearchRoutes } from './listing-search.js';

export const apiRoutes: FastifyPluginAsync = async (app) => {
  app.setErrorHandler(errorHandler);

  app.register(healthRoutes);

  app.register(listingSearchRoutes, {
    prefix: '/listings',
  });

  if (env.enableDealImport) {
    app.register(dealImportRoutes, {
      prefix: '/deals',
    });

    app.register(listingImportRoutes, {
      prefix: '/listings',
    });
  }
};