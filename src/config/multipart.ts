import type { FastifyMultipartOptions } from '@fastify/multipart';

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;

export const multipartOptions: FastifyMultipartOptions = {
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
    fields: 0,
    parts: 2,
  },
};