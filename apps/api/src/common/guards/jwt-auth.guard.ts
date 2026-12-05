import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { UsersService } from '../../modules/users/users.service';
import { IS_PUBLIC } from '../decorators';

export interface AccessTokenPayload {
  sub: string; // user id
  fid: string; // refresh-token family (session) id
  sv: number; // user session version
}

/**
 * Verifies the token, then rechecks the live user and session on every request.
 * Suspension, ban, deletion, logout (family revoked) and a session-version bump
 * therefore take effect immediately (legacy audit SEC-05 and SEC-09).
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly users: UsersService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()]);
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

    const user = await this.users.findActiveSession(payload.sub, payload.fid);
    if (!user || user.session_version !== payload.sv) throw new UnauthorizedException('Session ended');

    req.user = { id: user.id, role: user.role, status: user.status, familyId: payload.fid };
    return true;
  }
}
