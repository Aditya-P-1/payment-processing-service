import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, catchError, tap, throwError } from 'rxjs';
import { AppEvent } from '../constants/events';
import { RequestContext } from '../context/request-context';
import { sanitizeLogObject } from '../utils/mask';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const startedAt = Date.now();
    this.logger.log({
      event: AppEvent.REQUEST_RECEIVED,
      correlationId: RequestContext.getCorrelationId(),
      userId: RequestContext.getUserId(),
      method: req.method,
      path: req.originalUrl,
      userAgent: req.header('user-agent'),
      contentLength: req.header('content-length'),
      body: sanitizeLogObject((req.body ?? {}) as Record<string, unknown>),
    });
    return next.handle().pipe(
      tap(() =>
        this.logger.log({
          event: AppEvent.REQUEST_COMPLETED,
          correlationId: RequestContext.getCorrelationId(),
          userId: RequestContext.getUserId(),
          status: res.statusCode,
          duration: Date.now() - startedAt,
        }),
      ),
      catchError((error: unknown) => {
        this.logger.warn({
          event: AppEvent.REQUEST_FAILED,
          correlationId: RequestContext.getCorrelationId(),
          userId: RequestContext.getUserId(),
          status: res.statusCode,
          duration: Date.now() - startedAt,
        });
        return throwError(() => error);
      }),
    );
  }
}
