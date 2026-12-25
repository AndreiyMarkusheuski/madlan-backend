import { createClient } from 'redis';
import fp from 'fastify-plugin';

import { env } from '../config/env.js';

import { createRedisCache } from '../infrastructure/redis-cache.js';

import type { RedisProbe } from '../types/health.js';
import type { Cache } from '../types/cache.js';

const CONNECT_TIMEOUT_MS = 1500;

declare module 'fastify' {
  interface FastifyInstance {
    redisProbe: RedisProbe | undefined;
    cache: Cache | undefined;
  }
}

export function createRedisProbe(
  host: string,
  password?: string,
  onError?: (error: Error) => void,
): RedisProbe {
  const client = createClient({
    socket: {
      host,
      connectTimeout: CONNECT_TIMEOUT_MS,
      reconnectStrategy: false,
    },

    disableOfflineQueue: true,
    password: password || undefined,
  });

  client.on('error', (error) => {
    onError?.(error);
  });

  return {
    async ping() {
      if (!client.isOpen) {
        await client.connect();
      }

      return client.ping();
    },

    async reset() {
      if (client.isOpen) {
        await client.disconnect();
      }
    },
  };
}

export const redisPlugin = fp(
  async (app) => {
    const onError = (error: unknown) => {
      app.log.warn({ err: error }, 'Redis error');
    };

    const probe = env.redisHost
      ? createRedisProbe(
          env.redisHost,
          env.redisPassword,
          onError,
        )
      : undefined;

    const redisCache = env.redisHost
      ? createRedisCache(
          env.redisHost,
          env.redisPassword,
          onError,
        )
      : undefined;

    app.decorate('redisProbe', probe);
    app.decorate('cache', redisCache?.cache);

    app.addHook('onClose', async () => {
      await Promise.all([
        probe?.reset(),
        redisCache?.close(),
      ]);
    });
  },

  { name: 'redis' },
);