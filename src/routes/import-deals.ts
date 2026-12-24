import multipart from '@fastify/multipart';
import type { FastifyInstance } from 'fastify';
import { importController, importErrorHandler } from '../controllers/import-handler.js';

const MAX_FILE_BYTES = 2 * 1024 * 1024;

export async function registerImportRoute(app: FastifyInstance) {
  await app.register(multipart, { limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 0, parts: 2 } });
  app.setErrorHandler(importErrorHandler);
  app.post('/import', importController);
}
