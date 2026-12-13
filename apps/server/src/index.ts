import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env, validateRuntimeEnv } from './config/env.js';
import { logger } from './config/logger.js';
import {
  ensureSeeded,
  syncDefaultMenuAndBlogs,
  syncGujaratDecember2026Schedule,
} from './seeders/seed.js';

async function bootstrap() {
  validateRuntimeEnv();
  const { inMemory } = await connectDatabase();
  if (inMemory || env.nodeEnv === 'development' || env.autoSeed) {
    await ensureSeeded(false);
    await syncDefaultMenuAndBlogs();
    await syncGujaratDecember2026Schedule(false);
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    logger.info(
      { port: env.port, timezone: env.timezone, inMemory },
      `Ijtema India API listening on http://localhost:${env.port}`,
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Server failed to start');
  process.exit(1);
});
