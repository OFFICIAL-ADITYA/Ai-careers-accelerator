import { createApp } from './app.js';
import { createEmailClient } from './clients/email.client.js';
import { createPythonAiClient } from './clients/pythonAi.client.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { loadEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createStorageClient } from './config/storage.js';

async function bootstrap() {
  const config = loadEnv();
  const logger = createLogger({ level: config.LOG_LEVEL, env: config.NODE_ENV });

  await connectDatabase(config.MONGODB_URI, {
    dbName: config.MONGODB_DB_NAME,
    logger,
  });

  const pythonClient = createPythonAiClient({
    baseURL: config.PYTHON_SERVICE_URL,
    internalToken: config.PYTHON_SERVICE_TOKEN,
    timeoutMs: config.PYTHON_REQUEST_TIMEOUT_MS,
  });

  const emailClient = createEmailClient(config, logger);
  const storageClient = createStorageClient(config);

  const app = createApp(config, {
    logger,
    pythonClient,
    emailClient,
    storageClient,
  });

  const server = app.listen(config.PORT, () => {
    logger.info({ port: config.PORT, env: config.NODE_ENV }, 'NextOfSkill API Gateway listening');
  });

  const shutdown = async (signal) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    server.close(async () => {
      await disconnectDatabase(logger);
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to bootstrap NextOfSkill API Gateway:', err);
  process.exit(1);
});
