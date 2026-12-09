import mongoose from 'mongoose';

/**
 * Connects Mongoose to MongoDB Atlas or local MongoDB with bounded pools and timeouts.
 */
export async function connectDatabase(mongoUri, { dbName, logger } = {}) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(mongoUri, {
    ...(dbName ? { dbName } : {}),
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000,
  });
  logger?.info({ dbName: mongoose.connection.name }, 'Connected to MongoDB');
  return mongoose.connection;
}

export async function disconnectDatabase(logger) {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger?.info('Disconnected from MongoDB');
  }
}

export function getDatabaseHealth() {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
}
