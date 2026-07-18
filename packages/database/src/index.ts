import { MongoClient, type Db } from 'mongodb';

export class DatabaseClient {
  readonly client: MongoClient;
  readonly db: Db;
  constructor(uri: string, databaseName: string) {
    this.client = new MongoClient(uri);
    this.db = this.client.db(databaseName);
  }
  async connect(): Promise<void> {
    await this.client.connect();
  }
  async ping(): Promise<void> {
    await this.db.command({ ping: 1, maxTimeMS: 2000 });
  }
  async close(): Promise<void> {
    await this.client.close();
  }
}
