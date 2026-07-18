import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Ticket, TicketEvent, TicketMessage, TicketStatus } from '@resolveai/contracts';
import type { Collection, Db, Filter, WithId } from 'mongodb';
import { database } from '../runtime.js';
import type { OrganizationContext } from '../organizations/organization.repository.js';
import type {
  CreateTicketInput,
  CreateTicketMessageInput,
  ListTicketsInput,
  UpdateTicketInput,
} from './ticket.schemas.js';

type TicketRecord = Omit<Ticket, 'id' | 'createdAt' | 'updatedAt'> & {
  _id: string;
  createdAt: Date;
  updatedAt: Date;
  statusHistory: {
    fromStatus: TicketStatus | null;
    toStatus: TicketStatus;
    actorUserId: string;
    createdAt: Date;
  }[];
};
type MessageRecord = Omit<TicketMessage, 'id' | 'createdAt'> & {
  _id: string;
  createdAt: Date;
};
type EventRecord = {
  _id: string;
  organizationId: string;
  ticketId: string;
  actorUserId: string;
  type: string;
  fromStatus?: TicketStatus;
  toStatus?: TicketStatus;
  createdAt: Date;
  metadata?: Record<string, string>;
};
type TicketAuditRecord = {
  _id: string;
  actorId: string;
  organizationId: string;
  eventType: string;
  resource: string;
  outcome: 'succeeded';
  correlationId: string;
  metadata: Record<string, string>;
  createdAt: Date;
};

const toTicket = (record: WithId<TicketRecord>): Ticket => ({
  id: record._id,
  organizationId: record.organizationId,
  reference: record.reference,
  subject: record.subject,
  description: record.description,
  category: record.category,
  tags: record.tags,
  priority: record.priority,
  status: record.status,
  customerUserId: record.customerUserId,
  assignedMembershipId: record.assignedMembershipId,
  createdAt: record.createdAt.toISOString(),
  updatedAt: record.updatedAt.toISOString(),
});
const toMessage = (record: WithId<MessageRecord>): TicketMessage => ({
  id: record._id,
  organizationId: record.organizationId,
  ticketId: record.ticketId,
  authorUserId: record.authorUserId,
  kind: record.kind,
  body: record.body,
  createdAt: record.createdAt.toISOString(),
});
const toEvent = (record: WithId<EventRecord>): TicketEvent => ({
  id: record._id,
  organizationId: record.organizationId,
  ticketId: record.ticketId,
  actorUserId: record.actorUserId,
  type: record.type,
  ...(record.fromStatus ? { fromStatus: record.fromStatus } : {}),
  ...(record.toStatus ? { toStatus: record.toStatus } : {}),
  createdAt: record.createdAt.toISOString(),
});

@Injectable()
export class TicketRepository {
  private readonly tickets: Collection<TicketRecord>;
  private readonly messages: Collection<MessageRecord>;
  private readonly events: Collection<EventRecord>;
  private readonly counters: Collection<{ _id: string; organizationId: string; value: number }>;
  private readonly auditEvents: Collection<TicketAuditRecord>;
  private readonly memberships: Collection<{
    _id: string;
    organizationId: string;
    userId: string;
    role: string;
    status: string;
  }>;
  constructor(db: Db = database.db) {
    this.tickets = db.collection('tickets');
    this.messages = db.collection('ticketMessages');
    this.events = db.collection('ticketEvents');
    this.counters = db.collection('ticketCounters');
    this.auditEvents = db.collection('auditEvents');
    this.memberships = db.collection('memberships');
  }

  async create(context: OrganizationContext, input: CreateTicketInput): Promise<Ticket> {
    let counter;
    try {
      counter = await this.counters.findOneAndUpdate(
        { _id: context.organizationId, organizationId: context.organizationId },
        { $inc: { value: 1 }, $setOnInsert: { organizationId: context.organizationId } },
        { upsert: true, returnDocument: 'after' },
      );
    } catch (error) {
      if (!(typeof error === 'object' && error && 'code' in error && error.code === 11000))
        throw error;
      counter = await this.counters.findOneAndUpdate(
        { _id: context.organizationId, organizationId: context.organizationId },
        { $inc: { value: 1 } },
        { returnDocument: 'after' },
      );
    }
    if (!counter) throw new Error('Ticket counter was not created');
    const now = new Date();
    const record: TicketRecord = {
      _id: randomUUID(),
      organizationId: context.organizationId,
      reference: `TKT-${String(counter.value).padStart(6, '0')}`,
      subject: input.subject,
      description: input.description,
      category: input.category ?? null,
      tags: input.tags,
      priority: input.priority,
      status: 'new',
      customerUserId: context.userId,
      assignedMembershipId: null,
      createdAt: now,
      updatedAt: now,
      statusHistory: [
        { fromStatus: null, toStatus: 'new', actorUserId: context.userId, createdAt: now },
      ],
    };
    await this.tickets.insertOne(record);
    await this.events.insertOne({
      _id: randomUUID(),
      organizationId: context.organizationId,
      ticketId: record._id,
      actorUserId: context.userId,
      type: 'ticket.created',
      toStatus: 'new',
      createdAt: now,
    });
    return toTicket(record);
  }

  async list(context: OrganizationContext, input: ListTicketsInput, ownOnly: boolean) {
    const filter: Filter<TicketRecord> = { organizationId: context.organizationId };
    if (ownOnly) filter.customerUserId = context.userId;
    if (input.status) filter.status = input.status;
    if (input.priority) filter.priority = input.priority;
    if (input.search) filter.$text = { $search: input.search };
    const [items, total] = await Promise.all([
      this.tickets
        .find(filter)
        .sort({ updatedAt: -1 })
        .skip((input.page - 1) * input.limit)
        .limit(input.limit)
        .toArray(),
      this.tickets.countDocuments(filter),
    ]);
    return { items: items.map(toTicket), page: input.page, limit: input.limit, total };
  }

  async find(
    context: OrganizationContext,
    ticketId: string,
    ownOnly: boolean,
  ): Promise<Ticket | null> {
    const record = await this.tickets.findOne({
      _id: ticketId,
      organizationId: context.organizationId,
      ...(ownOnly ? { customerUserId: context.userId } : {}),
    });
    return record ? toTicket(record) : null;
  }

  async listMessages(context: OrganizationContext, ticketId: string, includeInternal: boolean) {
    const records = await this.messages
      .find({
        organizationId: context.organizationId,
        ticketId,
        ...(includeInternal ? {} : { kind: 'public' }),
      })
      .sort({ createdAt: 1 })
      .toArray();
    return records.map(toMessage);
  }

  async listEvents(context: OrganizationContext, ticketId: string): Promise<TicketEvent[]> {
    return (
      await this.events
        .find({
          organizationId: context.organizationId,
          ticketId,
          type: { $in: ['ticket.created', 'ticket.status_changed', 'ticket.updated'] },
        })
        .sort({ createdAt: 1 })
        .toArray()
    ).map(toEvent);
  }

  async recordAudit(
    context: OrganizationContext,
    eventType: string,
    resource: string,
    metadata: Record<string, string> = {},
  ): Promise<void> {
    await this.auditEvents.insertOne({
      _id: randomUUID(),
      actorId: context.userId,
      organizationId: context.organizationId,
      eventType,
      resource,
      outcome: 'succeeded',
      correlationId: randomUUID(),
      metadata,
      createdAt: new Date(),
    });
  }

  async addMessage(
    context: OrganizationContext,
    ticketId: string,
    input: CreateTicketMessageInput,
  ): Promise<TicketMessage> {
    const record: MessageRecord = {
      _id: randomUUID(),
      organizationId: context.organizationId,
      ticketId,
      authorUserId: context.userId,
      kind: input.kind,
      body: input.body,
      createdAt: new Date(),
    };
    await this.messages.insertOne(record);
    await this.tickets.updateOne(
      { _id: ticketId, organizationId: context.organizationId },
      { $set: { updatedAt: record.createdAt } },
    );
    await this.events.insertOne({
      _id: randomUUID(),
      organizationId: context.organizationId,
      ticketId,
      actorUserId: context.userId,
      type: 'ticket.message_added',
      createdAt: record.createdAt,
      metadata: { messageId: record._id, kind: record.kind },
    });
    return toMessage(record);
  }

  async isAssignableMembership(
    context: OrganizationContext,
    membershipId: string,
  ): Promise<boolean> {
    return Boolean(
      await this.memberships.findOne({
        _id: membershipId,
        organizationId: context.organizationId,
        status: 'active',
        role: { $in: ['support_agent', 'team_lead'] },
      }),
    );
  }

  async listAssignableMemberships(context: OrganizationContext) {
    return this.memberships
      .find(
        {
          organizationId: context.organizationId,
          status: 'active',
          role: { $in: ['support_agent', 'team_lead'] },
        },
        { projection: { _id: 1, userId: 1, role: 1 } },
      )
      .sort({ userId: 1 })
      .toArray();
  }

  async update(
    context: OrganizationContext,
    current: Ticket,
    input: UpdateTicketInput,
  ): Promise<Ticket | null> {
    const updatedAt = new Date();
    const changes: Partial<TicketRecord> = { updatedAt };
    if (input.status !== undefined) changes.status = input.status;
    if (input.priority !== undefined) changes.priority = input.priority;
    if (input.assignedMembershipId !== undefined)
      changes.assignedMembershipId = input.assignedMembershipId;
    const update =
      input.status && input.status !== current.status
        ? {
            $set: changes,
            $push: {
              statusHistory: {
                fromStatus: current.status,
                toStatus: input.status,
                actorUserId: context.userId,
                createdAt: updatedAt,
              },
            },
          }
        : { $set: changes };
    const record = await this.tickets.findOneAndUpdate(
      {
        _id: current.id,
        organizationId: context.organizationId,
        updatedAt: new Date(current.updatedAt),
      },
      update,
      { returnDocument: 'after' },
    );
    if (record && input.status && input.status !== current.status)
      await this.events.insertOne({
        _id: randomUUID(),
        organizationId: context.organizationId,
        ticketId: current.id,
        actorUserId: context.userId,
        type: 'ticket.status_changed',
        fromStatus: current.status,
        toStatus: input.status,
        createdAt: updatedAt,
      });
    else if (record)
      await this.events.insertOne({
        _id: randomUUID(),
        organizationId: context.organizationId,
        ticketId: current.id,
        actorUserId: context.userId,
        type: 'ticket.updated',
        createdAt: updatedAt,
      });
    return record ? toTicket(record) : null;
  }
}
