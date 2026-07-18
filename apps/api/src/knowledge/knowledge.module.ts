import { Module } from '@nestjs/common';
import { OrganizationModule } from '../organizations/organization.module.js';
import { KnowledgeController } from './knowledge.controller.js';
import { KnowledgeRepository } from './knowledge.repository.js';
import { KnowledgeService } from './knowledge.service.js';
@Module({
  imports: [OrganizationModule],
  controllers: [KnowledgeController],
  providers: [KnowledgeRepository, KnowledgeService],
})
export class KnowledgeModule {}
