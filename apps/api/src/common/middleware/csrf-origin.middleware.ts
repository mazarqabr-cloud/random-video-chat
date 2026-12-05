import { ForbiddenException, Injectable, NestMiddleware, Inject } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { APP_CONFIG, AppConfig } from '../../config/env.validation';
import { isAllowedRequestOrigin } from '../origin';

const SAFE = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfOriginMiddleware implements NestMiddleware {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  use(req: Request, _res: Response, next: NextFunction): void {
    if (SAFE.has(req.method)) return next();
    const ok = isAllowedRequestOrigin(
      { origin: req.headers.origin as string | undefined, referer: req.headers.referer as string | undefined },
      this.config.corsOrigins,
    );
    if (!ok) throw new ForbiddenException({ error: { code: 'FORBIDDEN', message: 'Origin not allowed' } });
    next();
  }
}
