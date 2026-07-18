import { randomUUID } from 'node:crypto';
import type { DatabaseClient } from '@resolveai/database';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { OrganizationRepository } from '../src/organizations/organization.repository.js';

const integration = describe.runIf(Boolean(process.env.MONGODB_URI));
integration('organization tenant isolation', () => {
  let database: DatabaseClient;
  let repository: OrganizationRepository;
  let connected = false;
  const userA = `integration-a-${randomUUID()}`;
  const userB = `integration-b-${randomUUID()}`;
  const createdOrganizationIds: string[] = [];
  beforeAll(async () => {
    const runtime = await import('../src/runtime.js');
    database = runtime.database;
    await database.connect();
    connected = true;
    const module = await import('../src/organizations/organization.repository.js');
    repository = new module.OrganizationRepository(database.db);
  });
  afterAll(async () => {
    if (!connected) return;
    await database.db
      .collection('memberships')
      .deleteMany({ organizationId: { $in: createdOrganizationIds } });
    await database.db
      .collection('organizations')
      .deleteMany({ _id: { $in: createdOrganizationIds } });
    await database.db.collection('securityEvents').deleteMany({ actorId: { $in: [userA, userB] } });
    await database.close();
  });
  it('derives access from user membership and scopes member mutations', async () => {
    const organizationA = await repository.create(userA, {
      name: 'Integration A',
      slug: `integration-a-${randomUUID()}`,
      timezone: 'Europe/Berlin',
    });
    const organizationB = await repository.create(userB, {
      name: 'Integration B',
      slug: `integration-b-${randomUUID()}`,
      timezone: 'Europe/Berlin',
    });
    createdOrganizationIds.push(organizationA.id, organizationB.id);
    expect(await repository.resolveContext(userB, organizationA.id)).toBeNull();
    const contextA = await repository.resolveContext(userA, organizationA.id);
    const contextB = await repository.resolveContext(userB, organizationB.id);
    if (!contextA || !contextB) throw new Error('Expected creator memberships');
    const [memberB] = await repository.listMembers(contextB);
    if (!memberB) throw new Error('Expected member');
    expect(await repository.updateMemberRole(contextA, memberB.id, 'support_agent')).toBeNull();
    expect((await repository.findMember(contextB, memberB.id))?.role).toBe('organization_admin');
    expect((await repository.findByContext(contextA))?.id).toBe(organizationA.id);
    expect((await repository.findByContext(contextB))?.id).toBe(organizationB.id);

    await repository.recordMissingMembership(userB, randomUUID());
    const securityEvent = await database.db
      .collection('securityEvents')
      .findOne({ actorId: userB });
    expect(securityEvent).not.toHaveProperty('organizationId');
  });
});
