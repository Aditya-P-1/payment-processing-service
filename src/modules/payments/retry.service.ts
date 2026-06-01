import { Injectable, Logger } from '@nestjs/common';
import { QueryRunner } from 'typeorm';
import { AppEvent } from '../../common/constants/events';
import { calculateBackoff } from '../../common/utils/backoff';
import { Transaction } from '../../database/entities/transaction.entity';
import { BankErrorCode, BankResult } from '../bank/types';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { KafkaTopic } from '../../common/constants/kafka-topics';
import { TransactionStateMachine } from '../transactions/transaction-state-machine';
import { TransactionStatus } from '../transactions/transaction-status.enum';

// Transient errors that should be retried
const RETRYABLE_ERRORS = new Set([
  BankErrorCode.NETWORK_TIMEOUT,
  BankErrorCode.RATE_LIMIT_EXCEEDED,
  BankErrorCode.HTTP_5XX,
  BankErrorCode.CONNECTION_ERROR,
]);

// Permanent errors that should NOT be retried
const NON_RETRYABLE_ERRORS = new Set([
  BankErrorCode.INSUFFICIENT_FUNDS,
  BankErrorCode.INVALID_CARD,
  BankErrorCode.CARD_EXPIRED,
  BankErrorCode.DECLINED_BY_ISSUER,
]);

export function isRetryable(errorCode: BankErrorCode): boolean {
  return RETRYABLE_ERRORS.has(errorCode);
}

export function isNonRetryable(errorCode: BankErrorCode): boolean {
  return NON_RETRYABLE_ERRORS.has(errorCode);
}

@Injectable()
export class RetryService {
  private readonly logger = new Logger(RetryService.name);
  constructor(private readonly kafka: KafkaProducerService) {}

  /** Executes a bank operation with retryable-error backoff and transaction state transitions. */
  async executeWithRetry(
    fn: () => Promise<BankResult>,
    context: {
      transaction: Transaction;
      queryRunner: QueryRunner;
      stateMachine: TransactionStateMachine;
      correlationId: string;
      maxAttempts?: number;
      baseDelayMs?: number;
    },
  ): Promise<BankResult> {
    const maxAttempts = context.maxAttempts ?? 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      context.transaction.attemptCount = attempt;
      await context.queryRunner.manager.save(Transaction, context.transaction);
      const result = await fn();
      // If success, return immediately
      if (result.success) return result;

      // If error is not retryable, return immediately
      if (!isRetryable(result.errorCode)) return result;

      // If this was the last attempt, publish to DLQ and return
      if (attempt === maxAttempts) {
        // best-effort publish to DLQ
        void this.kafka
          .publish(
            KafkaTopic.PAYMENT_DLQ,
                {
                  correlationId: context.correlationId,
                  userId: context.transaction.userId,
                  occurredAt: new Date().toISOString(),
                  transactionId: context.transaction.id,
                  status: context.transaction.status,
                  amount: context.transaction.amount,
                  currency: context.transaction.currency,
                  errorCode: result.errorCode,
                  attemptCount: context.transaction.attemptCount,
                },
            context.transaction.id,
          )
          .catch((err) =>
            this.logger.warn({ message: 'DLQ publish failed', error: err }),
          );
        return result;
      }
      const delayMs = calculateBackoff(attempt - 1, context.baseDelayMs ?? 500);
      this.logger.warn({
        event: AppEvent.PAYMENT_RETRY_ATTEMPT,
        attemptNumber: attempt,
        errorCode: result.errorCode,
        delayMs,
        transactionId: context.transaction.id,
        correlationId: context.correlationId,
        maxAttempts,
      });

      // publish a retry-attempt event to Kafka (best-effort)
      void this.kafka
        .publish(
          KafkaTopic.PAYMENT_RETRY,
          {
            correlationId: context.correlationId,
            userId: context.transaction.userId,
            occurredAt: new Date().toISOString(),
            transactionId: context.transaction.id,
            status: context.transaction.status,
            amount: context.transaction.amount,
            currency: context.transaction.currency,
            errorCode: result.errorCode,
            attemptNumber: attempt,
          },
          context.transaction.id,
        )
        .catch((err) =>
          this.logger.warn({ message: 'Retry publish failed', error: err }),
        );
      await context.stateMachine.transition(
        context.queryRunner,
        context.transaction,
        TransactionStatus.RETRYING,
        { reason: result.errorCode },
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      await context.stateMachine.transition(
        context.queryRunner,
        context.transaction,
        TransactionStatus.PROCESSING,
        { reason: `retry ${attempt + 1}` },
      );
    }
    throw new Error('unreachable retry loop');
  }
}
