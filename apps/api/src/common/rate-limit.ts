import { CanActivate, ExecutionContext, HttpException, HttpStatus, Inject, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { APP_CONFIG, AppConfig } from '../config/env.validation';

const KEY = 'rateLimit';
export const RateLimit = (limit: number, windowSeconds: number) => SetMetadata(KEY, { limit, windowSeconds });

/**
 * Fixed-window limiter, per process. Adequate for a single instance; replace
 * with a shared store before running several API instances.
 * Disabled under NODE_ENV=test so suites can create many accounts from one IP.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly hits = new Map<string, { count: number; resetAt: number }>();

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig, private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    if (this.config.nodeEnv === 'test') return true;
    const rule = this.reflector.getAllAndOverride<{ limit: number; windowSeconds: number } | undefined>(KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!rule) return true;
    const req = context.switchToHttp().getRequest();
    const id = `${req.ip}:${context.getClass().name}.${context.getHandler().name}`;
    const now = Date.now();
    const entry = this.hits.get(id);
    if (!entry || entry.resetAt <= now) {
      this.hits.set(id, { count: 1, resetAt: now + rule.windowSeconds * 1000 });
      this.prune(now);
      return true;
    }
    entry.count += 1;
    if (entry.count > rule.limit) {
      throw new HttpException({ error: { code: 'RATE_LIMITED', message: 'Too many requests' } }, HttpStatus.TOO_MANY_REQUESTS);
    }
    return true;
  }

  private prune(now: number): void {
    if (this.hits.size < 5000) return;
    for (const [key, value] of this.hits) if (value.resetAt <= now) this.hits.delete(key);
  }
}
