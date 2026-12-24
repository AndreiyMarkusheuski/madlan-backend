import { PrismaClient } from '@prisma/client';
import { insertDeals } from './infrastructure/deals.js';
import { z } from 'zod';
import { buildApp } from './app.js';
import { createRedisProbe } from './infrastructure/health.js';

const env = z
  .object({
    PORT: z.coerce.number().int().positive().default(4000),
    REDIS_HOST: z.string().optional(),
    REDIS_PASSWORD: z.string().optional(),
  })
  .parse(process.env);

const db = new PrismaClient();

// A new check reconnects on demand after a connection loss or probe timeout.
const redis = env.REDIS_HOST ? createRedisProbe(env.REDIS_HOST, env.REDIS_PASSWORD) : undefined;
const app = buildApp({
  postgres: { query: () => db.deal.findFirst({ select: { id: true } }) },
  redis,
  insertDeals: process.env.ENABLE_DEAL_IMPORT === 'true' ? (deals) => insertDeals(db, deals) : undefined,
});
app.addHook('onClose', async () => {
  redis?.reset();
  await db.$disconnect();
});

try {
  await app.listen({ port: env.PORT, host: '0.0.0.0' });
} catch {
  process.exitCode = 1;
  await app.close();
}

const shutdown = () => void app.close();
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
