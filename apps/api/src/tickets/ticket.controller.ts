import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { SessionGuard } from '../session.js';
import { ZodValidationPipe } from '../validation.js';
import {
  CurrentOrganization,
  OrganizationContextGuard,
  PermissionGuard,
  RequirePermission,
} from '../organizations/organization.authorization.js';
import type { OrganizationContext } from '../organizations/organization.repository.js';
import {
  createTicketMessageSchema,
  createTicketSchema,
  listTicketsSchema,
  ticketIdSchema,
  updateTicketSchema,
  type CreateTicketInput,
  type CreateTicketMessageInput,
  type ListTicketsInput,
  type UpdateTicketInput,
} from './ticket.schemas.js';
import { TicketService } from './ticket.service.js';

@Controller('v1/organizations/:organizationId/tickets')
@UseGuards(SessionGuard, OrganizationContextGuard, PermissionGuard)
export class TicketController {
  constructor(private readonly service: TicketService) {}

  @Post()
  @RequirePermission('tickets.create')
  create(
    @CurrentOrganization() context: OrganizationContext,
    @Body(new ZodValidationPipe(createTicketSchema)) input: CreateTicketInput,
  ) {
    return this.service.create(context, input);
  }

  @Get()
  @RequirePermission('tickets.read.own')
  list(
    @CurrentOrganization() context: OrganizationContext,
    @Query(new ZodValidationPipe(listTicketsSchema)) query: ListTicketsInput,
  ) {
    return this.service.list(context, query);
  }

  @Get('available/assignees')
  @RequirePermission('tickets.assign')
  assignees(@CurrentOrganization() context: OrganizationContext) {
    return this.service.assignees(context);
  }

  @Get(':ticketId')
  @RequirePermission('tickets.read.own')
  get(
    @CurrentOrganization() context: OrganizationContext,
    @Param('ticketId', new ZodValidationPipe(ticketIdSchema)) ticketId: string,
  ) {
    return this.service.get(context, ticketId);
  }

  @Post(':ticketId/messages')
  @RequirePermission('tickets.read.own')
  message(
    @CurrentOrganization() context: OrganizationContext,
    @Param('ticketId', new ZodValidationPipe(ticketIdSchema)) ticketId: string,
    @Body(new ZodValidationPipe(createTicketMessageSchema)) input: CreateTicketMessageInput,
  ) {
    return this.service.addMessage(context, ticketId, input);
  }

  @Patch(':ticketId')
  @RequirePermission('tickets.update')
  update(
    @CurrentOrganization() context: OrganizationContext,
    @Param('ticketId', new ZodValidationPipe(ticketIdSchema)) ticketId: string,
    @Body(new ZodValidationPipe(updateTicketSchema)) input: UpdateTicketInput,
  ) {
    return this.service.update(context, ticketId, input);
  }
}
