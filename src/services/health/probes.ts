import type {
  HealthDependencies,
  HealthProbes,
} from '../../types/health.js';

import {
  withinTimeout,
  TimeoutError,
} from '../../utils/timeout.js';

const DEFAULT_TIMEOUT_MS = 1500;
const REDIS_READY_RESPONSE = 'PONG';

export function createHealthProbes({
  postgres,
  redis,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}: HealthDependencies): HealthProbes {
  let pendingRedisProbe: Promise<boolean> | undefined;
  let pendingRedisReset: Promise<void> | undefined;

  function resetRedis(): void {
    if (!redis?.reset || pendingRedisReset) {
      return;
    }

    pendingRedisReset = Promise.resolve()
      .then(() => redis.reset?.())
      .then(
        () => undefined,
        () => undefined,
      )
      .finally(() => {
        pendingRedisReset = undefined;
      });
  }

  return {
    postgres: async () => {
      try {
        await withinTimeout(
          Promise.resolve().then(() => postgres.query()),
          timeoutMs,
        );

        return 'ready';
      } catch {
        return 'down';
      }
    },

    redis: () => {
      if (!redis || pendingRedisReset) {
        return Promise.resolve(false);
      }

      pendingRedisProbe ??= withinTimeout(
        Promise.resolve().then(() => redis.ping()),
        timeoutMs,
      )
        .then(
          (value) => value === REDIS_READY_RESPONSE,
          (error: unknown) => {
            if (error instanceof TimeoutError) {
              resetRedis();
            }

            return false;
          },
        )
        .finally(() => {
          pendingRedisProbe = undefined;
        });

      return pendingRedisProbe;
    },
  };
}