import { z } from 'zod';
import { buildApp } from './app.js';

const env = z.object({ PORT: z.coerce.number().int().positive().default(4000) }).parse(process.env);
const app = buildApp();

try {
  await app.listen({ port: env.PORT, host: '0.0.0.0' });
} catch {
  process.exitCode = 1;
  await app.close();
}

const shutdown = () => void app.close();
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
