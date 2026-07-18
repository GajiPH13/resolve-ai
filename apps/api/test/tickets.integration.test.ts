import { randomUUID } from 'node:crypto';
import type { DatabaseClient } from '@resolveai/database';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { OrganizationContext } from '../src/organizations/organization.repository.js';
import type { TicketRepository } from '../src/tickets/ticket.repository.js';

const integration = describe.runIf(Boolean(process.env.MONGODB_URI));
integration('ticket tenant isolation', () => {
  let database: DatabaseClient;
  let repository: TicketRepository;
  let connected = false;
  const organizationA = randomUUID();
  const organizationB = randomUUID();
  const contextA: OrganizationContext = {
    organizationId: organizationA,
    userId: 'customer-a',
    membershipId: randomUUID(),
    role: 'customer',
  };
  const contextB: OrganizationContext = {
    organizationId: organizationB,
    userId: 'agent-b',
    membershipId: randomUUID(),
    role: 'support_agent',
  };
  beforeAll(async () => {
    const runtime = await import('../src/runtime.js');
    database = runtime.database;
    await database.connect();
    connected = true;
    const module = await import('../src/tickets/ticket.repository.js');
    repository = new module.TicketRepository(database.db);
  });
  afterAll(async () => {
    if (!connected) return;
    const organizations = [organizationA, organizationB];
    await Promise.all([
      database.db.collection('tickets').deleteMany({ organizationId: { $in: organizations } }),
      database.db
        .collection('ticketMessages')
        .deleteMany({ organizationId: { $in: organizations } }),
      database.db.collection('ticketEvents').deleteMany({ organizationId: { $in: organizations } }),
      database.db
        .collection('ticketCounters')
        .deleteMany({ organizationId: { $in: organizations } }),
      database.db.collection('auditEvents').deleteMany({ organizationId: { $in: organizations } }),
    ]);
    await database.close();
  });
  it('never reads or writes a ticket through another organization context', async () => {
    const ticket = await repository.create(contextA, {
      subject: 'Tenant A issue',
      description: 'Private customer detail',
      category: null,
      tags: [],
      priority: 'normal',
    });
    expect(await repository.find(contextB, ticket.id, false)).toBeNull();
    expect((await repository.list(contextB, { page: 1, limit: 20 }, false)).items).toHaveLength(0);
    expect(await repository.update(contextB, ticket, { status: 'triaged' })).toBeNull();
    expect(await repository.listMessages(contextB, ticket.id, true)).toHaveLength(0);
    expect(await repository.listEvents(contextB, ticket.id)).toHaveLength(0);
  });
});
