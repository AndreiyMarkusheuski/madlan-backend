export type PostgresHealth = 'ready' | 'down';

export type DependencyHealth = 'up' | 'down';

export type HealthStatus =
  | 'ok'
  | 'degraded'
  | 'unavailable';

export interface HealthProbes {
  postgres: () => Promise<PostgresHealth>;
  redis: () => Promise<boolean>;
}

export interface HealthResult {
  status: HealthStatus;
  postgres: DependencyHealth;
  redis: DependencyHealth;
}

export interface RedisProbe {
  ping: () => Promise<string>;
  reset: () => Promise<void>;
}

export interface HealthDependencies {
  postgres: {
    query: () => Promise<unknown>;
  };
  redis?: {
    ping: () => Promise<string>;
    reset?: () => Promise<void>;
  };
  timeoutMs?: number;
}