import { parseEnvironment, apiEnvironmentSchema, type ApiEnvironment } from '@resolveai/config';
import { DatabaseClient } from '@resolveai/database';
import { RedisClient } from '@resolveai/redis';

export const environment: ApiEnvironment = parseEnvironment(apiEnvironmentSchema, process.env);
export const database = new DatabaseClient(environment.MONGODB_URI, environment.MONGODB_DB_NAME);
export const redis = new RedisClient(environment.REDIS_URL);
