import { Injectable, Logger } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { AppEvent } from '../../common/constants/events';
import { BankChargeRequest, BankErrorCode, BankResult } from './types';

const ERROR_MESSAGES: Record<BankErrorCode, string> = {
  [BankErrorCode.NETWORK_TIMEOUT]: 'Bank API did not respond (timeout)',
  [BankErrorCode.RATE_LIMIT_EXCEEDED]: 'Bank rate limit exceeded',
  [BankErrorCode.HTTP_5XX]: 'Bank returned HTTP 5xx error',
  [BankErrorCode.CONNECTION_ERROR]: 'Connection error to bank',
  [BankErrorCode.INSUFFICIENT_FUNDS]: 'Insufficient funds',
  [BankErrorCode.INVALID_CARD]: 'Invalid card',
  [BankErrorCode.CARD_EXPIRED]: 'Card expired',
  [BankErrorCode.DECLINED_BY_ISSUER]: 'Card declined by issuer',
};

@Injectable()
export class MockBankService {
  private readonly logger = new Logger(MockBankService.name);
  private random: () => number = Math.random;

  setRandomSource(random: () => number): void {
    this.random = random;
  }

  /** Simulates a bank card charge with deterministic weighted outcomes for tests. */
  async charge(request: BankChargeRequest): Promise<BankResult> {
    this.logger.log({
      event: AppEvent.BANK_CALL_SENT,
      correlationId: request.correlationId,
      amount: request.amount,
      currency: request.currency,
      maskedPan: request.maskedPan,
    });
    const outcome = this.chooseOutcome();
    // Network timeouts and connection errors take longer; others are normal
    const delayMs =
      outcome === BankErrorCode.NETWORK_TIMEOUT ||
      outcome === BankErrorCode.CONNECTION_ERROR
        ? this.randomBetween(2500, 3000)
        : this.randomBetween(100, 500);
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    const result =
      outcome === 'SUCCESS'
        ? {
            success: true as const,
            authorizationCode: `AUTH_${randomBytes(8).toString('hex').toUpperCase()}`,
            responseTimeMs: delayMs,
          }
        : {
            success: false as const,
            errorCode: outcome,
            errorMessage: ERROR_MESSAGES[outcome],
            responseTimeMs: delayMs,
          };
    this.logger.log({
      event: AppEvent.BANK_CALL_RECEIVED,
      correlationId: request.correlationId,
      result: result.success ? 'success' : result.errorCode,
      responseTimeMs: delayMs,
    });
    return result;
  }

  private chooseOutcome(): BankErrorCode | 'SUCCESS' {
    const roll = this.random();
    // Transient errors (retryable): ~5% total
    if (roll < 0.02) return BankErrorCode.NETWORK_TIMEOUT;    // 2%
    if (roll < 0.03) return BankErrorCode.RATE_LIMIT_EXCEEDED; // 1%
    if (roll < 0.04) return BankErrorCode.HTTP_5XX;           // 1%
    if (roll < 0.05) return BankErrorCode.CONNECTION_ERROR;   // 1%
    // Permanent errors (non-retryable): ~10% total
    if (roll < 0.08) return BankErrorCode.INSUFFICIENT_FUNDS; // 3%
    if (roll < 0.10) return BankErrorCode.INVALID_CARD;       // 2%
    if (roll < 0.12) return BankErrorCode.CARD_EXPIRED;       // 2%
    if (roll < 0.15) return BankErrorCode.DECLINED_BY_ISSUER; // 3%
    // Success: 85%
    return 'SUCCESS';
  }

  private randomBetween(min: number, max: number): number {
    return Math.floor(min + this.random() * (max - min + 1));
  }
}
