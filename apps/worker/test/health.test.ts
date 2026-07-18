import { once } from 'node:events';
import { afterEach, describe, expect, it } from 'vitest';
import { createHealthServer } from '../src/health.js';
const ok = { ping: (): Promise<void> => Promise.resolve() };
const servers: ReturnType<typeof createHealthServer>[] = [];
afterEach(() => servers.splice(0).forEach((server) => server.close()));
describe('worker health', () => {
  it('reports liveness', async () => {
    const server = createHealthServer(ok, ok);
    servers.push(server);
    server.listen(0);
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No address');
    const response = await fetch(`http://127.0.0.1:${String(address.port)}/health/live`);
    expect(response.status).toBe(200);
  });
  it('reports dependency failure', async () => {
    const failing = { ping: (): Promise<void> => Promise.reject(new Error('down')) };
    const server = createHealthServer(ok, failing);
    servers.push(server);
    server.listen(0);
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('No address');
    const response = await fetch(`http://127.0.0.1:${String(address.port)}/health/ready`);
    expect(response.status).toBe(503);
  });
});
