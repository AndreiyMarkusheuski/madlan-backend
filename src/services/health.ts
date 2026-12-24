export type PostgresHealth = 'ready' | 'down';
export interface HealthProbes {
  postgres: () => Promise<PostgresHealth>;
  redis: () => Promise<boolean>;
}
export interface HealthResult {
  status: 'ok' | 'degraded' | 'unavailable';
  postgres: 'up' | 'down';
  redis: 'up' | 'down';
}

export function createHealthService(probes: HealthProbes): () => Promise<HealthResult> {
  return async () => {
    const [postgres, redis] = await Promise.all([probes.postgres(), probes.redis()]);
    return {
      status: postgres !== 'ready' ? 'unavailable' : redis ? 'ok' : 'degraded',
      postgres: postgres === 'down' ? 'down' : 'up',
      redis: redis ? 'up' : 'down',
    };
  };
}
