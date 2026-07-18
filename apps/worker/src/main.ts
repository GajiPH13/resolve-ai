import { parseEnvironment, workerEnvironmentSchema } from '@resolveai/config';
import { DatabaseClient } from '@resolveai/database';
import { RedisClient } from '@resolveai/redis';
import { createHealthServer } from './health.js';

const environment = parseEnvironment(workerEnvironmentSchema, process.env);
const database = new DatabaseClient(environment.MONGODB_URI, environment.MONGODB_DB_NAME);
const redis = new RedisClient(environment.REDIS_URL);
await Promise.all([database.connect(), redis.connect()]);
const server = createHealthServer(database, redis);
server.listen(environment.WORKER_PORT, '0.0.0.0');
const shutdown = (): void => {
  server.close(() => void Promise.allSettled([database.close(), redis.close()]));
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
