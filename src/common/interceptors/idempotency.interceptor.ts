import {
  CallHandler,
  ExecutionContext,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  Observable,
  from,
  of,
  switchMap,
  tap,
  catchError,
  throwError,
} from 'rxjs';
import { validate as isUuid, version as uuidVersion } from 'uuid';
import {
  DuplicateRequestInProgressException,
  InvalidIdempotencyKeyException,
} from '../exceptions';

export interface IdempotencyEntry {
  status: 'processing' | 'completed';
  userId: string;
  responseStatus: number;
  responseBody: string;
  createdAt: string;
}

export interface IdempotencyStore {
  get(key: string): Promise<IdempotencyEntry | null>;
  set(key: string, entry: IdempotencyEntry, ttlSeconds: number): Promise<void>;
  setProcessing(key: string, ttlSeconds: number): Promise<boolean>;
  delete(key: string): Promise<void>;
}

@Injectable()
export class InMemoryIdempotencyStore implements IdempotencyStore {
  private readonly values = new Map<
    string,
    { entry: IdempotencyEntry; expiresAt: number }
  >();

  async get(key: string): Promise<IdempotencyEntry | null> {
    const item = this.values.get(key);
    if (!item || item.expiresAt < Date.now()) {
      this.values.delete(key);
      return null;
    }
    return item.entry;
  }

  async set(
    key: string,
    entry: IdempotencyEntry,
    ttlSeconds: number,
  ): Promise<void> {
    this.values.set(key, { entry, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  async setProcessing(key: string, ttlSeconds: number): Promise<boolean> {
    if (await this.get(key)) return false;
    await this.set(
      key,
      {
        status: 'processing',
        userId: '',
        responseStatus: HttpStatus.ACCEPTED,
        responseBody: '',
        createdAt: new Date().toISOString(),
      },
      ttlSeconds,
    );
    return true;
  }

  async delete(key: string): Promise<void> {
    this.values.delete(key);
  }
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly store: IdempotencyStore = new InMemoryIdempotencyStore();

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    const userId = req.user?.id ?? 'anonymous';
    const rawKey = req.header('Idempotency-Key');
    if (!rawKey || !isUuid(rawKey) || uuidVersion(rawKey) !== 4)
      throw new InvalidIdempotencyKeyException();
    const key = `idempotency:${userId}:${rawKey}`;
    return from(this.resolveExisting(key, userId, res)).pipe(
      switchMap((existing) => {
        if (existing !== null) return of(existing);
        return next.handle().pipe(
          tap(
            (body) =>
              void this.store.set(
                key,
                {
                  status: 'completed',
                  userId,
                  responseStatus: res.statusCode,
                  responseBody: JSON.stringify(body),
                  createdAt: new Date().toISOString(),
                },
                86400,
              ),
          ),
          catchError((error: unknown) =>
            from(this.store.delete(key)).pipe(
              switchMap(() => throwError(() => error)),
            ),
          ),
        );
      }),
    );
  }

  private async resolveExisting(
    key: string,
    userId: string,
    res: Response,
  ): Promise<unknown | null> {
    const entry = await this.store.get(key);
    if (entry?.status === 'completed') {
      res.status(entry.responseStatus);
      return JSON.parse(entry.responseBody) as unknown;
    }
    if (entry?.status === 'processing')
      throw new DuplicateRequestInProgressException();
    const locked = await this.store.setProcessing(key, 30);
    if (!locked) throw new DuplicateRequestInProgressException();
    await this.store.set(
      key,
      {
        status: 'processing',
        userId,
        responseStatus: HttpStatus.ACCEPTED,
        responseBody: '',
        createdAt: new Date().toISOString(),
      },
      30,
    );
    return null;
  }
}
