import multipart from '@fastify/multipart';
import type { FastifyPluginAsync } from 'fastify';

import { multipartOptions } from '../config/multipart.js';
import { importListingsController } from '../controllers/import-listings.js';

export const listingImportRoutes: FastifyPluginAsync = async (app) => {
  await app.register(multipart, multipartOptions);

  app.post('/import', importListingsController);
};