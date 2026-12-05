import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { UsersService } from '../../modules/users/users.service';
import { IS_PUBLIC } from '../decorators';

export interface AccessTokenPayload {
  sub: string;
  sv: number;
}

/**
 * Verifies the token and then rechecks the live user record and session
 * version, so suspension, ban, logout and role change take effect at once
 * (legacy audit SEC-05 and SEC-09).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest();
    const header: string | undefined = req.headers?.authorization;
    if (!header?.startsWith('Bearer ')) throw new UnauthorizedException('Missing bearer token');

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(header.slice(7));
    } catch {
      throw new UnauthorizedException('Invalid token');
    }

    const user = await this.users.findActiveById(payload.sub);
    if (!user) throw new UnauthorizedException('Account unavailable');
    if (user.sessionVersion !== payload.sv) throw new UnauthorizedException('Session revoked');

    req.user = { id: user.id, role: user.role, status: user.status };
    return true;
  }
}
