import { registerImportRoute } from './routes/import-deals.js';
import type { InsertDeals } from './services/import-deals.js';
import Fastify from 'fastify';
import { createHealthProbes, type HealthDependencies } from './infrastructure/health.js';
import { registerHealthRoute } from './routes/health.js';
import { createHealthService } from './services/health.js';

export type { HealthDependencies } from './infrastructure/health.js';

export function buildApp(dependencies: HealthDependencies & { insertDeals?: InsertDeals }) {
  const app = Fastify({ logger: false });
  registerHealthRoute(app, createHealthService(createHealthProbes(dependencies)));
  if (dependencies.insertDeals) app.register(registerImportRoute, { insert: dependencies.insertDeals });
  return app;
}
