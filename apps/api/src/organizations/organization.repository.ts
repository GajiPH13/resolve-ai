import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Membership, Organization, OrganizationRole } from '@resolveai/contracts';
import type { Collection, Db, WithId } from 'mongodb';
import { database } from '../runtime.js';
import type { CreateOrganizationInput, UpdateOrganizationInput } from './organization.schemas.js';

type OrganizationRecord = Omit<Organization, 'id' | 'createdAt' | 'updatedAt'> & {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
};
type MembershipRecord = Omit<Membership, 'id' | 'createdAt' | 'updatedAt'> & {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
};
type AuditEventRecord = {
  _id: string;
  actorId: string;
  organizationId: string;
  eventType: string;
  resource: string;
  outcome: 'succeeded' | 'denied';
  correlationId: string;
  metadata: Record<string, string>;
  createdAt: Date;
};
type SecurityEventRecord = {
  _id: string;
  actorId: string;
  eventType: 'authorization.denied';
  resource: 'organization';
  outcome: 'denied';
  correlationId: string;
  metadata: { reason: 'membership_missing' };
  createdAt: Date;
};
export type OrganizationContext = {
  organizationId: string;
  userId: string;
  membershipId: string;
  role: OrganizationRole;
};

const toOrganization = (record: WithId<OrganizationRecord>): Organization => ({
  id: record._id,
  name: record.name,
  slug: record.slug,
  timezone: record.timezone,
  branding: record.branding,
  supportEmail: record.supportEmail,
  createdAt: record.createdAt.toISOString(),
  updatedAt: record.updatedAt.toISOString(),
});
const toMembership = (record: WithId<MembershipRecord>): Membership => ({
  id: record._id,
  organizationId: record.organizationId,
  userId: record.userId,
  role: record.role,
  status: record.status,
  createdAt: record.createdAt.toISOString(),
  updatedAt: record.updatedAt.toISOString(),
});

@Injectable()
export class OrganizationRepository {
  private readonly organizations: Collection<OrganizationRecord>;
  private readonly memberships: Collection<MembershipRecord>;
  private readonly auditEvents: Collection<AuditEventRecord>;
  private readonly securityEvents: Collection<SecurityEventRecord>;
  private readonly sessions: Collection<{ userId: string }>;
  constructor(db: Db = database.db) {
    this.organizations = db.collection('organizations');
    this.memberships = db.collection('memberships');
    this.auditEvents = db.collection('auditEvents');
    this.securityEvents = db.collection('securityEvents');
    this.sessions = db.collection('session');
  }

  async create(userId: string, input: CreateOrganizationInput): Promise<Organization> {
    const now = new Date();
    const organizationId = randomUUID();
    const record: OrganizationRecord = {
      _id: organizationId,
      name: input.name,
      slug: input.slug,
      timezone: input.timezone,
      branding: { primaryColor: null },
      supportEmail: null,
      createdBy: userId,
      createdAt: now,
      updatedAt: now,
    };
    await this.organizations.insertOne(record);
    try {
      await this.memberships.insertOne({
        _id: randomUUID(),
        organizationId,
        userId,
        role: 'organization_admin',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      });
    } catch (error) {
      await this.organizations.deleteOne({ _id: organizationId, createdBy: userId });
      throw error;
    }
    return toOrganization(record);
  }

  async listForUser(userId: string): Promise<Organization[]> {
    const memberships = await this.memberships
      .find({ userId, status: 'active' }, { projection: { organizationId: 1 } })
      .toArray();
    const ids = memberships.map((membership) => membership.organizationId);
    if (ids.length === 0) return [];
    return (
      await this.organizations
        .find({ _id: { $in: ids } })
        .sort({ name: 1 })
        .toArray()
    ).map(toOrganization);
  }

  async resolveContext(
    userId: string,
    organizationId: string,
  ): Promise<OrganizationContext | null> {
    const membership = await this.memberships.findOne({ organizationId, userId, status: 'active' });
    return membership
      ? {
          organizationId: membership.organizationId,
          userId,
          membershipId: membership._id,
          role: membership.role,
        }
      : null;
  }

  async findByContext(context: OrganizationContext): Promise<Organization | null> {
    const record = await this.organizations.findOne({ _id: context.organizationId });
    return record ? toOrganization(record) : null;
  }

  async update(
    context: OrganizationContext,
    input: UpdateOrganizationInput,
  ): Promise<Organization | null> {
    const changes: Partial<OrganizationRecord> = { updatedAt: new Date() };
    if (input.name !== undefined) changes.name = input.name;
    if (input.timezone !== undefined) changes.timezone = input.timezone;
    if (input.branding !== undefined) changes.branding = input.branding;
    if (input.supportEmail !== undefined) changes.supportEmail = input.supportEmail;
    const record = await this.organizations.findOneAndUpdate(
      { _id: context.organizationId },
      { $set: changes },
      { returnDocument: 'after' },
    );
    return record ? toOrganization(record) : null;
  }

  async listMembers(context: OrganizationContext): Promise<Membership[]> {
    return (
      await this.memberships
        .find({ organizationId: context.organizationId })
        .sort({ createdAt: 1 })
        .toArray()
    ).map(toMembership);
  }

  async findMember(context: OrganizationContext, membershipId: string): Promise<Membership | null> {
    const record = await this.memberships.findOne({
      _id: membershipId,
      organizationId: context.organizationId,
    });
    return record ? toMembership(record) : null;
  }

  async updateMemberRole(
    context: OrganizationContext,
    membershipId: string,
    role: Exclude<OrganizationRole, 'customer'>,
  ): Promise<Membership | null> {
    const record = await this.memberships.findOneAndUpdate(
      { _id: membershipId, organizationId: context.organizationId, status: 'active' },
      { $set: { role, updatedAt: new Date() } },
      { returnDocument: 'after' },
    );
    return record ? toMembership(record) : null;
  }

  async countAdministrators(context: OrganizationContext): Promise<number> {
    return this.memberships.countDocuments({
      organizationId: context.organizationId,
      role: 'organization_admin',
      status: 'active',
    });
  }

  async recordRoleChange(
    context: OrganizationContext,
    membership: Membership,
    previousRole: OrganizationRole,
  ): Promise<void> {
    await this.auditEvents.insertOne({
      _id: randomUUID(),
      actorId: context.userId,
      organizationId: context.organizationId,
      eventType: 'membership.role_changed',
      resource: `membership:${membership.id}`,
      outcome: 'succeeded',
      correlationId: randomUUID(),
      metadata: { previousRole, newRole: membership.role, targetUserId: membership.userId },
      createdAt: new Date(),
    });
  }

  async recordPermissionDenial(
    context: OrganizationContext,
    permission: string,
    correlationId: string,
  ): Promise<void> {
    await this.auditEvents.insertOne({
      _id: randomUUID(),
      actorId: context.userId,
      organizationId: context.organizationId,
      eventType: 'authorization.denied',
      resource: 'organization',
      outcome: 'denied',
      correlationId,
      metadata: { reason: 'permission_missing', permission },
      createdAt: new Date(),
    });
  }

  async recordMissingMembership(actorId: string, correlationId: string): Promise<void> {
    await this.securityEvents.insertOne({
      _id: randomUUID(),
      actorId,
      eventType: 'authorization.denied',
      resource: 'organization',
      outcome: 'denied',
      correlationId,
      metadata: { reason: 'membership_missing' },
      createdAt: new Date(),
    });
  }

  async revokeUserSessions(userId: string): Promise<void> {
    await this.sessions.deleteMany({ userId });
  }
}
