import type { FastifyRequest } from 'fastify';

import { ERROR_CODES } from '../errors/error-codes.js';
import { UploadError } from '../errors/upload-error.js';

export async function readUpload(
  request: FastifyRequest,
): Promise<Buffer> {
  if (request.headers.origin) {
    throw new UploadError(
      403,
      ERROR_CODES.BROWSER_UPLOAD_DISABLED,
    );
  }

  if (!request.isMultipart()) {
    throw new UploadError(
      415,
      ERROR_CODES.EXPECTED_MULTIPART,
    );
  }

  let file: Buffer | undefined;

  try {
    for await (const part of request.parts()) {
      if (part.type !== 'file') {
        throw new UploadError(400, ERROR_CODES.EXPECTED_FILE);
      }

      if (
        part.fieldname !== 'file' ||
        !part.filename ||
        file
      ) {
        part.file.resume();

        throw new UploadError(400, ERROR_CODES.EXPECTED_FILE);
      }

      file = await part.toBuffer();
    }
  } catch (error) {
    if (error instanceof UploadError) {
      throw error;
    }

    if (
      error instanceof Error &&
      'code' in error &&
      error.code === 'FST_REQ_FILE_TOO_LARGE'
    ) {
      throw new UploadError(413, ERROR_CODES.FILE_TOO_LARGE, {
        cause: error,
      });
    }

    throw new UploadError(400, ERROR_CODES.INVALID_UPLOAD, {
      cause: error,
    });
  }

  if (!file?.length) {
    throw new UploadError(400, ERROR_CODES.EXPECTED_FILE);
  }

  return file;
}