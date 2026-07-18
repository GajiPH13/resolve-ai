import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { AuthSession } from '../session.js';
import type {
  CreateOrganizationInput,
  UpdateMembershipInput,
  UpdateOrganizationInput,
} from './organization.schemas.js';
import { OrganizationRepository, type OrganizationContext } from './organization.repository.js';

@Injectable()
export class OrganizationService {
  constructor(private readonly organizations: OrganizationRepository) {}
  create(session: AuthSession, input: CreateOrganizationInput) {
    return this.organizations.create(session.user.id, input).catch((error: unknown) => {
      if (typeof error === 'object' && error && 'code' in error && error.code === 11000)
        throw new ConflictException({
          type: 'https://resolveai.dev/problems/slug-conflict',
          title: 'Organization slug is unavailable',
          status: 409,
        });
      throw error;
    });
  }
  list(session: AuthSession) {
    return this.organizations.listForUser(session.user.id);
  }
  async get(context: OrganizationContext) {
    const organization = await this.organizations.findByContext(context);
    if (!organization) throw new NotFoundException();
    return organization;
  }
  async update(context: OrganizationContext, input: UpdateOrganizationInput) {
    const organization = await this.organizations.update(context, input);
    if (!organization) throw new NotFoundException();
    return organization;
  }
  listMembers(context: OrganizationContext) {
    return this.organizations.listMembers(context);
  }
  async updateMember(
    context: OrganizationContext,
    membershipId: string,
    input: UpdateMembershipInput,
  ) {
    const target = await this.organizations.findMember(context, membershipId);
    if (!target) throw new NotFoundException();
    if (target.role === input.role) return target;
    if (
      target.userId === context.userId &&
      target.role === 'organization_admin' &&
      input.role !== 'organization_admin'
    )
      throw new ForbiddenException({
        type: 'https://resolveai.dev/problems/self-demotion',
        title: 'Administrators cannot demote themselves',
        status: 403,
      });
    if (
      target.role === 'organization_admin' &&
      input.role !== 'organization_admin' &&
      (await this.organizations.countAdministrators(context)) <= 1
    )
      throw new ConflictException({
        type: 'https://resolveai.dev/problems/last-administrator',
        title: 'The last administrator cannot be demoted',
        status: 409,
      });
    const membership = await this.organizations.updateMemberRole(context, membershipId, input.role);
    if (!membership) throw new NotFoundException();
    if (
      target.role === 'organization_admin' &&
      input.role !== 'organization_admin' &&
      (await this.organizations.countAdministrators(context)) === 0
    ) {
      await this.organizations.updateMemberRole(context, membershipId, 'organization_admin');
      throw new ConflictException({
        type: 'https://resolveai.dev/problems/last-administrator',
        title: 'The last administrator cannot be demoted',
        status: 409,
      });
    }
    await this.organizations.recordRoleChange(context, membership, target.role);
    await this.organizations.revokeUserSessions(membership.userId);
    return membership;
  }
}
