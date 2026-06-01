import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

export class RequestContext {
  static readonly storage = new AsyncLocalStorage<Map<string, string>>();

  static run<T>(callback: () => T, values = new Map<string, string>()): T {
    return this.storage.run(values, callback);
  }

  static getCorrelationId(): string {
    return this.storage.getStore()?.get('correlationId') ?? randomUUID();
  }

  static getUserId(): string | null {
    return this.storage.getStore()?.get('userId') ?? null;
  }

  static set(key: string, value: string): void {
    this.storage.getStore()?.set(key, value);
  }
}
