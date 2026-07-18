import { database } from '../runtime.js';

export async function ensureOrganizationIndexes(): Promise<void> {
  await Promise.all([
    database.db
      .collection('organizations')
      .createIndex({ slug: 1 }, { unique: true, name: 'organizations_slug_unique' }),
    database.db
      .collection('memberships')
      .createIndex(
        { organizationId: 1, userId: 1 },
        { unique: true, name: 'memberships_organization_user_unique' },
      ),
    database.db
      .collection('memberships')
      .createIndex({ userId: 1, status: 1 }, { name: 'memberships_user_status' }),
    database.db
      .collection('memberships')
      .createIndex(
        { organizationId: 1, role: 1, status: 1 },
        { name: 'memberships_organization_role_status' },
      ),
    database.db
      .collection('auditEvents')
      .createIndex({ organizationId: 1, createdAt: -1 }, { name: 'audit_organization_created' }),
    database.db
      .collection('securityEvents')
      .createIndex({ actorId: 1, createdAt: -1 }, { name: 'security_actor_created' }),
    database.db
      .collection('tickets')
      .createIndex(
        { organizationId: 1, reference: 1 },
        { unique: true, name: 'tickets_org_reference' },
      ),
    database.db
      .collection('tickets')
      .createIndex({ organizationId: 1, updatedAt: -1 }, { name: 'tickets_org_updated' }),
    database.db
      .collection('tickets')
      .createIndex(
        { organizationId: 1, subject: 'text', description: 'text' },
        { name: 'tickets_org_search' },
      ),
    database.db
      .collection('ticketMessages')
      .createIndex(
        { organizationId: 1, ticketId: 1, createdAt: 1 },
        { name: 'messages_org_ticket_created' },
      ),
    database.db
      .collection('ticketEvents')
      .createIndex(
        { organizationId: 1, ticketId: 1, createdAt: 1 },
        { name: 'events_org_ticket_created' },
      ),
  ]);
}

if (process.argv[1]?.endsWith('ensure-indexes.ts')) {
  await database.connect();
  try {
    await ensureOrganizationIndexes();
  } finally {
    await database.close();
  }
}
