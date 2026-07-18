import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { SessionGuard } from './session.js';
import { OrganizationModule } from './organizations/organization.module.js';
import { TicketModule } from './tickets/ticket.module.js';
@Module({
  imports: [OrganizationModule, TicketModule],
  controllers: [AppController],
  providers: [SessionGuard],
})
export class AppModule {}
