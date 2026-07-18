import { Module } from '@nestjs/common';
import { OrganizationController } from './organization.controller.js';
import { OrganizationContextGuard, PermissionGuard } from './organization.authorization.js';
import { OrganizationRepository } from './organization.repository.js';
import { OrganizationService } from './organization.service.js';
@Module({
  controllers: [OrganizationController],
  providers: [
    OrganizationRepository,
    OrganizationService,
    OrganizationContextGuard,
    PermissionGuard,
  ],
  exports: [OrganizationRepository, OrganizationContextGuard, PermissionGuard],
})
export class OrganizationModule {}
