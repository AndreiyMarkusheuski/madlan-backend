import { createClient } from 'redis';

import { CACHE_CONFIG } from '../config/cache.js';
import type { Cache } from '../types/cache.js';

export function createRedisCache(
  host: string,
  password?: string,
  onError?: (error: unknown) => void,
) {
  const client = createClient({
    socket: {
      host,
      connectTimeout: CACHE_CONFIG.connection.timeoutMs,
      reconnectStrategy: false,
    },

    disableOfflineQueue: true,
    password: password || undefined,
  });

  client.on('error', (error) => {
    onError?.(error);
  });

  let connecting: Promise<unknown> | undefined;
  let closed = false;

  async function ensureConnection(): Promise<void> {
    if (closed) {
      throw new Error('Redis cache is closed');
    }

    if (client.isReady) {
      return;
    }

    if (!connecting) {
      connecting = client.connect().finally(() => {
        connecting = undefined;
      });
    }

    await connecting;
  }

  async function execute<T>(
    operation: () => Promise<T>,
    fallback: T,
  ): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;

    try {
      return await Promise.race([
        (async () => {
          await ensureConnection();

          if (timedOut || closed) {
            return fallback;
          }

          return operation();
        })(),

        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            timedOut = true;
            reject(new Error('Redis cache timeout'));
          }, CACHE_CONFIG.connection.commandTimeoutMs);
        }),
      ]);
    } catch (error) {
      onError?.(error);

      return fallback;
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    }
  }

  const cache: Cache = {
    get(key) {
      return execute(
        () => client.get(key),
        null,
      );
    },

    async set(key, value, ttlSeconds) {
      await execute(
        () => client.set(key, value, {
          EX: ttlSeconds,
        }),
        null,
      );
    },

    async setIfAbsent(key, value, ttlSeconds) {
      const result = await execute(
        () => client.set(key, value, {
          EX: ttlSeconds,
          NX: true,
        }),
        null,
      );

      return result === 'OK';
    },

    async delete(key) {
      await execute(
        () => client.del(key),
        0,
      );
    },
  };

  return {
    cache,

    async close() {
      closed = true;

      if (client.isOpen) {
        await client.disconnect();
      }
    },
  };
}