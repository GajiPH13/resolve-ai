import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { fromNodeHeaders } from 'better-auth/node';
import type { Request } from 'express';
import { auth } from './auth.js';

export type AuthSession = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

@Injectable()
export class SessionGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request & { authSession?: AuthSession }>();
    const session = await auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
    if (!session)
      throw new UnauthorizedException({
        type: 'https://resolveai.dev/problems/unauthorized',
        title: 'Authentication required',
        status: 401,
      });
    request.authSession = session;
    return true;
  }
}

export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthSession => {
    const session = context
      .switchToHttp()
      .getRequest<Request & { authSession?: AuthSession }>().authSession;
    if (!session) throw new UnauthorizedException();
    return session;
  },
);
