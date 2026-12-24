import { createClient } from 'redis';
import type { HealthProbes } from '../services/health.js';
import { withinTimeout } from '../utils/timeout.js';

export interface HealthDependencies {
  postgres: { query: () => Promise<unknown> };
  redis?: { ping: () => Promise<string>; reset?: () => void };
  timeoutMs?: number;
}

export function createHealthProbes(dependencies: HealthDependencies): HealthProbes {
  const timeoutMs = dependencies.timeoutMs ?? 1500;
  let pending: Promise<boolean> | undefined;
  return {
    postgres: () => withinTimeout(dependencies.postgres.query(), timeoutMs)
      .then(() => 'ready', () => 'down'),
    redis: () => {
      const { redis } = dependencies;
      if (!redis) return Promise.resolve(false);
      // Share one outstanding probe so a stalled cache cannot accumulate commands.
      pending ??= withinTimeout(redis.ping(), timeoutMs, redis.reset)
        .then(value => value === 'PONG', () => false)
        .finally(() => { pending = undefined; });
      return pending;
    },
  };
}

export function createRedisProbe(host: string, password?: string) {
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
