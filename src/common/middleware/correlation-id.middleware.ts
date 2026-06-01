import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { RequestContext } from '../context/request-context';

export function correlationIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const header = req.header('x-correlation-id');
  const correlationId = header && header.length > 0 ? header : randomUUID();
  res.setHeader('X-Correlation-ID', correlationId);
  RequestContext.run(() => next(), new Map([['correlationId', correlationId]]));
}
