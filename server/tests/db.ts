import { afterAll, afterEach, beforeAll } from 'vitest';
import mongoose from 'mongoose';

/**
 * Gives a test file a real, empty MongoDB.
 * Uses TEST_MONGODB_URI when set (e.g. a local mongod), otherwise starts an
 * in-memory server with mongodb-memory-server.
 */
export function useTestDb(): void {
  let stop: (() => Promise<unknown>) | undefined;

  beforeAll(async () => {
    let uri = process.env.TEST_MONGODB_URI;
    if (!uri) {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      const server = await MongoMemoryServer.create();
      uri = server.getUri();
      stop = () => server.stop();
    }
    await mongoose.connect(uri);
    await mongoose.syncIndexes(); // unique indexes back the duplicate-username tests
  });

  afterEach(async () => {
    const collections = await mongoose.connection.db!.collections();
    await Promise.all(collections.map(c => c.deleteMany({})));
  });

  afterAll(async () => {
    await mongoose.disconnect();
    await stop?.();
  });
}
