import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hasPermission } from '../organizations/authorization.js';
import type { OrganizationContext } from '../organizations/organization.repository.js';
import { TicketRepository } from './ticket.repository.js';
import type {
  CreateTicketInput,
  CreateTicketMessageInput,
  ListTicketsInput,
  UpdateTicketInput,
} from './ticket.schemas.js';
import { canTransition } from './ticket.transitions.js';

@Injectable()
export class TicketService {
  constructor(private readonly tickets: TicketRepository) {}
  async create(context: OrganizationContext, input: CreateTicketInput) {
    const ticket = await this.tickets.create(context, input);
    await this.tickets.recordAudit(context, 'ticket.created', `ticket:${ticket.id}`);
    return ticket;
  }
  async list(context: OrganizationContext, input: ListTicketsInput) {
    const result = await this.tickets.list(
      context,
      input,
      !hasPermission(context.role, 'tickets.read.all'),
    );
    await this.tickets.recordAudit(context, 'ticket.inbox_viewed', 'tickets');
    return result;
  }
  assignees(context: OrganizationContext) {
    return this.tickets.listAssignableMemberships(context);
  }
  async get(context: OrganizationContext, ticketId: string) {
    const ownOnly = !hasPermission(context.role, 'tickets.read.all');
    const ticket = await this.tickets.find(context, ticketId, ownOnly);
    if (!ticket) throw new NotFoundException();
    const [messages, events] = await Promise.all([
      this.tickets.listMessages(context, ticketId, !ownOnly),
      this.tickets.listEvents(context, ticketId),
    ]);
    await this.tickets.recordAudit(context, 'ticket.viewed', `ticket:${ticket.id}`);
    return { ticket, messages, events };
  }
  async addMessage(
    context: OrganizationContext,
    ticketId: string,
    input: CreateTicketMessageInput,
  ) {
    const ownOnly = !hasPermission(context.role, 'tickets.read.all');
    const ticket = await this.tickets.find(context, ticketId, ownOnly);
    if (!ticket) throw new NotFoundException();
    if (input.kind === 'internal' && !hasPermission(context.role, 'tickets.note'))
      throw new ForbiddenException({
        title: 'Internal notes require support permission',
        status: 403,
      });
    if (input.kind === 'public' && ownOnly && ticket.customerUserId !== context.userId)
      throw new ForbiddenException();
    const message = await this.tickets.addMessage(context, ticketId, input);
    await this.tickets.recordAudit(context, 'ticket.message_added', `ticket:${ticketId}`, {
      kind: input.kind,
    });
    return message;
  }
  async update(context: OrganizationContext, ticketId: string, input: UpdateTicketInput) {
    const current = await this.tickets.find(context, ticketId, false);
    if (!current) throw new NotFoundException();
    if (input.assignedMembershipId !== undefined) {
      if (!hasPermission(context.role, 'tickets.assign')) throw new ForbiddenException();
      if (
        input.assignedMembershipId &&
        !(await this.tickets.isAssignableMembership(context, input.assignedMembershipId))
      )
        throw new NotFoundException();
    }
    if (input.status && !canTransition(current.status, input.status))
      throw new ConflictException({ title: 'Invalid ticket status transition', status: 409 });
    const updated = await this.tickets.update(context, current, input);
    if (!updated)
      throw new ConflictException({ title: 'Ticket changed; reload and try again', status: 409 });
    await this.tickets.recordAudit(context, 'ticket.updated', `ticket:${ticketId}`);
    return updated;
  }
}
