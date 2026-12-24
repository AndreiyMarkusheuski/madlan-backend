import Fastify from 'fastify';

export interface HealthDependencies {
  postgres: { query: (sql: string) => Promise<unknown> };
  redis?: { ping: () => Promise<string>; reset?: () => void };
  timeoutMs?: number;
}

function withinTimeout<T>(operation: Promise<T>, timeoutMs: number, onTimeout?: () => void): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('health check timed out'));
      onTimeout?.();
    }, timeoutMs);
  });
  return Promise.race([operation, timeout]).finally(() => clearTimeout(timer));
}

export function buildApp(dependencies: HealthDependencies) {
  const app = Fastify({ logger: false });
  const timeoutMs = dependencies.timeoutMs ?? 1500;

  // Share one outstanding probe so a stalled cache cannot accumulate commands.
  let pending: Promise<boolean> | undefined;
  function checkRedis() {
    const { redis } = dependencies;
    if (!redis) return Promise.resolve(false);
    pending ??= withinTimeout(redis.ping(), timeoutMs, redis.reset)
      .then(value => value === 'PONG', () => false)
      .finally(() => { pending = undefined; });
    return pending;
  }

  app.get('/api/health', async (_request, reply) => {
    const [postgresResult, redisResult] = await Promise.all([
      withinTimeout(dependencies.postgres.query('SELECT 1'), timeoutMs)
        .then(() => true, () => false),
      checkRedis(),
    ]);

    if (!postgresResult) {
      return reply.code(503).send({ status: 'unavailable', postgres: 'down', redis: redisResult ? 'up' : 'down' });
    }
    return reply.code(200).send({ status: redisResult ? 'ok' : 'degraded', postgres: 'up', redis: redisResult ? 'up' : 'down' });
  });

  return app;
}
