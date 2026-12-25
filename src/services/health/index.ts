import type {
    HealthProbes,
    HealthResult,
    HealthStatus,
  } from '../../types/health.js';
  
  export function createHealthService(
    probes: HealthProbes,
  ): () => Promise<HealthResult> {
    return async () => {
      const [postgres, redis] = await Promise.all([
        probes.postgres(),
        probes.redis(),
      ]);
  
      const isPostgresReady = postgres === 'ready';
  
      const status: HealthStatus = !isPostgresReady
        ? 'unavailable'
        : redis
          ? 'ok'
          : 'degraded';
  
      return {
        status,
        postgres: isPostgresReady ? 'up' : 'down',
        redis: redis ? 'up' : 'down',
      };
    };
  }