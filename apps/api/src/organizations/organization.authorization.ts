import { randomUUID } from 'node:crypto';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthSession } from '../session.js';
import { hasPermission, type Permission } from './authorization.js';
import { organizationIdSchema } from './organization.schemas.js';
import { OrganizationRepository, type OrganizationContext } from './organization.repository.js';

type OrganizationRequest = Request & {
  authSession?: AuthSession;
  organizationContext?: OrganizationContext;
};
const PERMISSION = 'resolveai.permission';
export const RequirePermission = (permission: Permission): MethodDecorator =>
  SetMetadata(PERMISSION, permission);

@Injectable()
export class OrganizationContextGuard implements CanActivate {
  constructor(private readonly organizations: OrganizationRepository) {}
  async canActivate(execution: ExecutionContext): Promise<boolean> {
    const request = execution.switchToHttp().getRequest<OrganizationRequest>();
    if (!request.authSession) throw new UnauthorizedException();
    const candidate = organizationIdSchema.safeParse(request.params.organizationId);
    if (!candidate.success)
      throw new ForbiddenException({
        type: 'https://resolveai.dev/problems/forbidden',
        title: 'Organization access denied',
        status: 403,
      });
    const context = await this.organizations.resolveContext(
      request.authSession.user.id,
      candidate.data,
    );
    if (!context) {
      const correlationHeader = request.headers['x-correlation-id'];
      await this.organizations.recordMissingMembership(
        request.authSession.user.id,
        typeof correlationHeader === 'string' ? correlationHeader : randomUUID(),
      );
      throw new ForbiddenException({
        type: 'https://resolveai.dev/problems/forbidden',
        title: 'Organization access denied',
        status: 403,
      });
    }
    request.organizationContext = context;
    return true;
  }
}

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly organizations: OrganizationRepository,
  ) {}
  async canActivate(execution: ExecutionContext): Promise<boolean> {
    const permission = this.reflector.get<Permission | undefined>(
      PERMISSION,
      execution.getHandler(),
    );
    if (!permission) return true;
    const context = execution.switchToHttp().getRequest<OrganizationRequest>().organizationContext;
    if (!context) throw new ForbiddenException();
    if (!hasPermission(context.role, permission)) {
      const correlationHeader = execution.switchToHttp().getRequest<OrganizationRequest>().headers[
        'x-correlation-id'
      ];
      await this.organizations.recordPermissionDenial(
        context,
        permission,
        typeof correlationHeader === 'string' ? correlationHeader : randomUUID(),
      );
      throw new ForbiddenException({
        type: 'https://resolveai.dev/problems/forbidden',
        title: 'Permission denied',
        status: 403,
      });
    }
    return true;
  }
}

export const CurrentOrganization = createParamDecorator(
  (_data: unknown, execution: ExecutionContext): OrganizationContext => {
    const context = execution.switchToHttp().getRequest<OrganizationRequest>().organizationContext;
    if (!context) throw new ForbiddenException();
    return context;
  },
);
