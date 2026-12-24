import { createClient } from 'redis';
import fp from 'fastify-plugin';

type RedisProbe = { ping: () => Promise<string>; reset: () => void };

declare module 'fastify' {
  interface FastifyInstance { redisProbe: RedisProbe | undefined }
}

export function createRedisProbe(host: string, password?: string): RedisProbe {
  const client = createClient({
    socket: { host, connectTimeout: 1500, reconnectStrategy: false },
    disableOfflineQueue: true,
    password: password || undefined,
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

export const redisPlugin = fp(async (app) => {
  const redis = process.env.REDIS_HOST
    ? createRedisProbe(process.env.REDIS_HOST, process.env.REDIS_PASSWORD)
    : undefined;
  app.decorate('redisProbe', redis);
  app.addHook('onClose', async () => { redis?.reset(); });
});
