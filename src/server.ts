import { buildApp } from './app.js';
import { env } from './config/env.js';

const app = buildApp();

let isShuttingDown = false;

async function shutdown(): Promise<void> {
  if (isShuttingDown) return;

  isShuttingDown = true;

  try {
    await app.close();
  } catch (error) {
    app.log.error({ err: error }, 'Application shutdown failed');
    process.exitCode = 1;
  }
}

process.once('SIGINT', () => void shutdown());
process.once('SIGTERM', () => void shutdown());

try {
  await app.listen({
    port: env.port,
    host: '0.0.0.0',
  });
} catch (error) {
  app.log.error({ err: error }, 'Application startup failed');

  process.exitCode = 1;

  await shutdown();
}