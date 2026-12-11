import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { env } from './env.js';
import { logger } from './logger.js';

let memoryServer: MongoMemoryServer | null = null;

export async function connectDatabase(): Promise<{ inMemory: boolean }> {
  if (mongoose.connection.readyState === 1) {
    return { inMemory: Boolean(memoryServer) };
  }

  if (env.useInMemoryDb || env.nodeEnv === 'test') {
    memoryServer = await MongoMemoryServer.create();
    const uri = memoryServer.getUri();
    await mongoose.connect(uri);
    logger.info({ uri }, 'Connected to in-memory MongoDB instance');
    return { inMemory: true };
  }

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: env.nodeEnv === 'production' ? 15000 : 3500,
    });
    logger.info('Connected to MongoDB');
    return { inMemory: false };
  } catch (err) {
    if (env.nodeEnv !== 'production') {
      logger.warn(
        { err: (err as Error).message },
        'MongoDB daemon unreachable in development; starting mongodb-memory-server fallback',
      );
      memoryServer = await MongoMemoryServer.create();
      await mongoose.connect(memoryServer.getUri());
      logger.info('Connected to fallback in-memory MongoDB instance');
      return { inMemory: true };
    }
    throw err;
  }
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
