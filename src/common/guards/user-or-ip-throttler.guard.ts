import { ThrottlerGuard } from '@nestjs/throttler';
import { ExecutionContext, Injectable } from '@nestjs/common';

@Injectable()
export class UserOrIpThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    const user = req.user;
    if (user?.id) return `user_${user.id}`;

    const forwarded = req.headers?.['x-forwarded-for'];
    const forwardedIp = Array.isArray(forwarded)
      ? forwarded[0]
      : typeof forwarded === 'string'
      ? forwarded.split(',')[0].trim()
      : undefined;

    const ip =
      forwardedIp ||
      req.socket?.remoteAddress ||
      req.connection?.remoteAddress ||
      req.ip ||
      'unknown';

    return `ip_${ip}`;
  }
}