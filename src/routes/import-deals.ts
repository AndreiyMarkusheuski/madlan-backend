import multipart from '@fastify/multipart';
import type { FastifyPluginAsync } from 'fastify';

import { multipartOptions } from '../config/multipart.js';
import { importDealsController } from '../controllers/import-deals.js';

export const dealImportRoutes: FastifyPluginAsync = async (app) => {
  await app.register(multipart, multipartOptions);

  app.post('/import', importDealsController);
};