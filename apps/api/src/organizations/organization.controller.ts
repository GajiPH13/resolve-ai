import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CurrentSession, SessionGuard, type AuthSession } from '../session.js';
import { ZodValidationPipe } from '../validation.js';
import {
  CurrentOrganization,
  OrganizationContextGuard,
  PermissionGuard,
  RequirePermission,
} from './organization.authorization.js';
import {
  createOrganizationSchema,
  membershipIdSchema,
  updateMembershipSchema,
  updateOrganizationSchema,
  type CreateOrganizationInput,
  type UpdateMembershipInput,
  type UpdateOrganizationInput,
} from './organization.schemas.js';
import type { OrganizationContext } from './organization.repository.js';
import { OrganizationService } from './organization.service.js';

@Controller('v1/organizations')
export class OrganizationController {
  constructor(private readonly service: OrganizationService) {}
  @Post() @UseGuards(SessionGuard) create(
    @CurrentSession() session: AuthSession,
    @Body(new ZodValidationPipe(createOrganizationSchema)) input: CreateOrganizationInput,
  ) {
    return this.service.create(session, input);
  }
  @Get() @UseGuards(SessionGuard) list(@CurrentSession() session: AuthSession) {
    return this.service.list(session);
  }
  @Get(':organizationId')
  @UseGuards(SessionGuard, OrganizationContextGuard, PermissionGuard)
  @RequirePermission('organization.read')
  get(@CurrentOrganization() context: OrganizationContext) {
    return this.service.get(context);
  }
  @Patch(':organizationId')
  @UseGuards(SessionGuard, OrganizationContextGuard, PermissionGuard)
  @RequirePermission('organization.update')
  update(
    @CurrentOrganization() context: OrganizationContext,
    @Body(new ZodValidationPipe(updateOrganizationSchema)) input: UpdateOrganizationInput,
  ) {
    return this.service.update(context, input);
  }
  @Get(':organizationId/members')
  @UseGuards(SessionGuard, OrganizationContextGuard, PermissionGuard)
  @RequirePermission('members.read')
  members(@CurrentOrganization() context: OrganizationContext) {
    return this.service.listMembers(context);
  }
  @Patch(':organizationId/members/:membershipId')
  @UseGuards(SessionGuard, OrganizationContextGuard, PermissionGuard)
  @RequirePermission('members.update')
  updateMember(
    @CurrentOrganization() context: OrganizationContext,
    @Param('membershipId', new ZodValidationPipe(membershipIdSchema)) membershipId: string,
    @Body(new ZodValidationPipe(updateMembershipSchema)) input: UpdateMembershipInput,
  ) {
    return this.service.updateMember(context, membershipId, input);
  }
}
