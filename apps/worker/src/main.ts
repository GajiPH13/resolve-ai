import { parseEnvironment, workerEnvironmentSchema } from '@resolveai/config';
import { DatabaseClient } from '@resolveai/database';
import { RedisClient } from '@resolveai/redis';
import { createHealthServer } from './health.js';
import { Worker } from 'bullmq';
import { createKnowledgeProcessor } from './knowledge.js';

const environment = parseEnvironment(workerEnvironmentSchema, process.env);
const database = new DatabaseClient(environment.MONGODB_URI, environment.MONGODB_DB_NAME);
const redis = new RedisClient(environment.REDIS_URL);
await Promise.all([database.connect(), redis.connect()]);
const redisUrl = new URL(environment.REDIS_URL);
const knowledgeProcessor = createKnowledgeProcessor(database.db, environment);
const queueWorker = new Worker<unknown>(
  environment.KNOWLEDGE_QUEUE_NAME,
  (job) => knowledgeProcessor(job.data),
  {
    connection: {
      host: redisUrl.hostname,
      port: Number(redisUrl.port || 6379),
      username: redisUrl.username || undefined,
      password: redisUrl.password || undefined,
      db: redisUrl.pathname.length > 1 ? Number(redisUrl.pathname.slice(1)) : 0,
      ...(redisUrl.protocol === 'rediss:' ? { tls: {} } : {}),
    },
    concurrency: 2,
  },
);
const server = createHealthServer(database, redis);
server.listen(environment.WORKER_PORT, '0.0.0.0');
const shutdown = (): void => {
  server.close(
    () => void Promise.allSettled([queueWorker.close(), database.close(), redis.close()]),
  );
};
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
