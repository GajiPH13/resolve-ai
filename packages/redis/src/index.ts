import { Redis } from 'ioredis';
export class RedisClient {
  readonly client: Redis;
  constructor(url: string) {
    this.client = new Redis(url, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 3000,
    });
  }
  async connect(): Promise<void> {
    if (this.client.status === 'wait') await this.client.connect();
  }
  async ping(): Promise<void> {
    await this.client.ping();
  }
  async close(): Promise<void> {
    if (this.client.status !== 'end') await this.client.quit();
  }
}
