import { existsSync } from 'node:fs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';

const LOCAL_SYSTEM_MONGOD_PATHS = [
  process.env.MONGO_SYSTEM_BINARY,
  'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe',
  'C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe',
].filter(Boolean);

/**
 * Connects Mongoose to an isolated test database, preferring `TEST_MONGODB_URI` or a
 * local `mongod` binary if present, otherwise launching `MongoMemoryServer` with its
 * platform-compatible default binary version (supports Ubuntu 24.04, Windows, and macOS).
 */
export async function startTestMongo(dbName) {
  if (process.env.TEST_MONGODB_URI) {
    await mongoose.connect(process.env.TEST_MONGODB_URI, { dbName });
    return null;
  }

  const systemBinary = LOCAL_SYSTEM_MONGOD_PATHS.find((p) => existsSync(p));
  const mongoServer = await MongoMemoryServer.create(
    systemBinary ? { binary: { systemBinary } } : undefined
  );
  await mongoose.connect(mongoServer.getUri(), { dbName });
  return mongoServer;
}

export async function stopTestMongo(mongoServer) {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}
