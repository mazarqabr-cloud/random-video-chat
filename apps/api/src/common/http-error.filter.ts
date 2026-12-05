import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Response } from 'express';
import type { ErrorCode } from '@rvc/contracts';

/** Uniform error envelope; never leaks raw database or driver errors. */
@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse() as Record<string, unknown>;
      if (body && typeof body === 'object' && 'error' in body) {
        res.status(status).json(body);
        return;
      }
      const code: ErrorCode = status === 404 ? 'RESOURCE_NOT_FOUND'
        : status === 401 ? 'UNAUTHORIZED'
        : status === 403 ? 'FORBIDDEN'
        : status === 409 ? 'CONFLICT'
        : status === 429 ? 'RATE_LIMITED'
        : 'VALIDATION_FAILED';
      res.status(status).json({ error: { code, message: exception.message, details: body } });
      return;
    }
    this.logger.error('Unhandled error', exception instanceof Error ? exception.stack : String(exception));
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ error: { code: 'INTERNAL', message: 'Internal error' } });
  }
}
