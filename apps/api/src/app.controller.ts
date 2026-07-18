import { Controller, Get, HttpCode, ServiceUnavailableException, UseGuards } from '@nestjs/common';
import type { Health } from '@resolveai/contracts';
import { database, redis } from './runtime.js';
import { CurrentSession, SessionGuard, type AuthSession } from './session.js';

const response = (
  service: string,
  status: 'ok' | 'error',
  dependencies?: Record<string, 'up' | 'down'>,
): Health => ({
  status,
  service,
  version: process.env.npm_package_version ?? '0.0.0',
  timestamp: new Date().toISOString(),
  ...(dependencies ? { dependencies } : {}),
});

@Controller('v1')
export class AppController {
  @Get('health/live') live(): Health {
    return response('api', 'ok');
  }

  @Get('health/ready')
  @HttpCode(200)
  async ready(): Promise<Health> {
    const dependencies: Record<string, 'up' | 'down'> = { mongodb: 'down', redis: 'down' };
    await Promise.allSettled([
      database.ping().then(() => {
        dependencies.mongodb = 'up';
      }),
      redis.ping().then(() => {
        dependencies.redis = 'up';
      }),
    ]);
    if (Object.values(dependencies).includes('down'))
      throw new ServiceUnavailableException(response('api', 'error', dependencies));
    return response('api', 'ok', dependencies);
  }

  @Get('version') version(): Health {
    return response('api', 'ok');
  }

  @Get('me')
  @UseGuards(SessionGuard)
  me(@CurrentSession() session: AuthSession): {
    user: { id: string; name: string; email: string; emailVerified: boolean };
  } {
    return {
      user: {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        emailVerified: session.user.emailVerified,
      },
    };
  }
}
