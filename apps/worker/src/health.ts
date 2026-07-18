import { createServer, type Server } from 'node:http';
import type { Health } from '@resolveai/contracts';
type Dependency = { ping(): Promise<void> };

export function createHealthServer(database: Dependency, redis: Dependency): Server {
  return createServer((request, response) => {
    void (async () => {
      const send = (statusCode: number, body: Health): void => {
        response.writeHead(statusCode, { 'content-type': 'application/json' });
        response.end(JSON.stringify(body));
      };
      const base = {
        service: 'worker',
        version: process.env.npm_package_version ?? '0.0.0',
        timestamp: new Date().toISOString(),
      };
      if (request.url === '/health/live' || request.url === '/version')
        return send(200, { ...base, status: 'ok' });
      if (request.url === '/health/ready') {
        const dependencies: Record<string, 'up' | 'down'> = { mongodb: 'down', redis: 'down' };
        await Promise.allSettled([
          database.ping().then(() => {
            dependencies.mongodb = 'up';
          }),
          redis.ping().then(() => {
            dependencies.redis = 'up';
          }),
        ]);
        const ok = !Object.values(dependencies).includes('down');
        return send(ok ? 200 : 503, { ...base, status: ok ? 'ok' : 'error', dependencies });
      }
      send(404, { ...base, status: 'error' });
    })();
  });
}
