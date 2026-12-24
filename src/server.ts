import { Pool } from 'pg';
import { createClient } from 'redis';
import { z } from 'zod';
import { buildApp } from './app.js';

const env = z.object({
  PORT: z.coerce.number().int().positive().default(4000),
  REDIS_HOST: z.string().optional(),
  REDIS_PASSWORD: z.string().optional(),
}).parse(process.env);

const pool = new Pool({ connectionTimeoutMillis: 1500, query_timeout: 1500 });
pool.on('error', () => undefined);

function createRedisProbe(host: string) {
  const client = createClient({
    socket: { host, connectTimeout: 1500, reconnectStrategy: false },
    disableOfflineQueue: true,
    password: env.REDIS_PASSWORD || undefined,
  });
  client.on('error', () => undefined);
  const reset = () => {
    if (client.isOpen) void client.disconnect().catch(() => undefined);
  };
  return {
    async ping() {
      if (!client.isOpen) await client.connect();
      return client.ping();
    },
    reset,
  };
}

// A new check reconnects on demand after a connection loss or probe timeout.
const redis = env.REDIS_HOST ? createRedisProbe(env.REDIS_HOST) : undefined;
const app = buildApp({ postgres: pool, redis, timeoutMs: 1500 });
app.addHook('onClose', async () => {
  redis?.reset();
  await pool.end();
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
