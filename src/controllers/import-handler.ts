import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { createDealPersistence } from '../services/deal-persistence.js';
import { importDeals } from '../services/import-deals.js';

class UploadError extends Error {
  constructor(readonly statusCode: number, readonly errorCode: string) {
    super(errorCode);
  }
}

async function readUpload(request: FastifyRequest): Promise<Buffer> {
  if (request.headers.origin) throw new UploadError(403, 'browser_upload_disabled');
  if (!request.isMultipart()) throw new UploadError(415, 'expected_multipart');

  let file: Buffer | undefined;
  try {
    for await (const part of request.parts()) {
      if (part.type !== 'file' || part.fieldname !== 'file' || !part.filename || file) {
        if (part.type === 'file') part.file.resume();
        throw new UploadError(400, 'expected_file');
      }
      file = await part.toBuffer();
    }
  } catch (error) {
    if (error instanceof UploadError) throw error;
    if ((error as { code?: string }).code === 'FST_REQ_FILE_TOO_LARGE') {
      throw new UploadError(413, 'file_too_large');
    }
    throw new UploadError(400, 'invalid_upload');
  }
  if (!file?.length) throw new UploadError(400, 'expected_file');
  return file;
}

export async function importController(request: FastifyRequest, reply: FastifyReply) {
  const file = await readUpload(request);
  let result: Awaited<ReturnType<typeof importDeals>>;
  try {
    const insert = createDealPersistence(request.server.prisma);
    result = await importDeals(file, insert);
  } catch {
    throw new UploadError(503, 'insert_failed');
  }
  return reply.code('error' in result ? 400 : 200).send(result);
}

export function importErrorHandler(error: FastifyError, _request: FastifyRequest, reply: FastifyReply) {
  if (error instanceof UploadError) return reply.code(error.statusCode).send({ error: error.errorCode });
  if (error.statusCode === 415) return reply.code(415).send({ error: 'expected_multipart' });
  return reply.code(400).send({ error: 'invalid_upload' });
}
