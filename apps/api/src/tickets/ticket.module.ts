import { Module } from '@nestjs/common';
import { OrganizationModule } from '../organizations/organization.module.js';
import { TicketController } from './ticket.controller.js';
import { TicketRepository } from './ticket.repository.js';
import { TicketService } from './ticket.service.js';

@Module({
  imports: [OrganizationModule],
  controllers: [TicketController],
  providers: [TicketRepository, TicketService],
})
export class TicketModule {}
