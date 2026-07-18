import { randomUUID } from 'node:crypto';
import type { DatabaseClient } from '@resolveai/database';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { OrganizationContext } from '../src/organizations/organization.repository.js';
import type { KnowledgeRepository } from '../src/knowledge/knowledge.repository.js';
const integration = describe.runIf(Boolean(process.env.MONGODB_URI));
integration('knowledge tenant and source isolation', () => {
  let database: DatabaseClient;
  let repository: KnowledgeRepository;
  const organizationA = randomUUID();
  const organizationB = randomUUID();
  const documentId = randomUUID();
  const versionId = randomUUID();
  const chunkId = randomUUID();
  const context = (organizationId: string): OrganizationContext => ({
    organizationId,
    userId: 'agent',
    membershipId: randomUUID(),
    role: 'support_agent',
  });
  beforeAll(async () => {
    const runtime = await import('../src/runtime.js');
    database = runtime.database;
    await database.connect();
    const module = await import('../src/knowledge/knowledge.repository.js');
    repository = new module.KnowledgeRepository(database.db);
    await database.db.collection('knowledgeChunks').insertOne({
      _id: chunkId,
      organizationId: organizationA,
      documentId,
      versionId,
      version: 1,
      title: 'Source policy',
      accessScope: 'support',
      active: true,
      deletedAt: null,
      ordinal: 0,
      page: 2,
      text: 'Exact source sentence.',
      embedding: [1, 0],
    });
  });
  afterAll(async () => {
    await database.db
      .collection('knowledgeChunks')
      .deleteMany({ organizationId: { $in: [organizationA, organizationB] } });
    await database.close();
  });
  it('returns exact source text only inside the verified organization', async () => {
    expect(
      (await repository.citation(context(organizationA), documentId, versionId, chunkId))?.text,
    ).toBe('Exact source sentence.');
    expect(
      await repository.citation(context(organizationB), documentId, versionId, chunkId),
    ).toBeNull();
  });
  it('excludes inactive and deleted sources', async () => {
    await database.db
      .collection('knowledgeChunks')
      .updateOne({ _id: chunkId, organizationId: organizationA }, { $set: { active: false } });
    expect(
      await repository.citation(context(organizationA), documentId, versionId, chunkId),
    ).toBeNull();
    await database.db
      .collection('knowledgeChunks')
      .updateOne(
        { _id: chunkId, organizationId: organizationA },
        { $set: { active: true, deletedAt: new Date() } },
      );
    expect(
      await repository.citation(context(organizationA), documentId, versionId, chunkId),
    ).toBeNull();
  });
});
