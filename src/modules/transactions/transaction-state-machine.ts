import { Injectable } from '@nestjs/common';
import { QueryRunner } from 'typeorm';
import { TransactionEvent } from '../../database/entities/transaction-event.entity';
import { Transaction } from '../../database/entities/transaction.entity';
import { InvalidStateTransitionException } from '../../common/exceptions';
import { TransactionStatus } from './transaction-status.enum';

const VALID_TRANSITIONS: Record<TransactionStatus, TransactionStatus[]> = {
  [TransactionStatus.INITIATED]: [TransactionStatus.PROCESSING],
  [TransactionStatus.PROCESSING]: [
    TransactionStatus.AUTHORIZED,
    TransactionStatus.FAILED,
    TransactionStatus.RETRYING,
  ],
  [TransactionStatus.RETRYING]: [
    TransactionStatus.PROCESSING,
    TransactionStatus.FAILED,
  ],
  [TransactionStatus.AUTHORIZED]: [TransactionStatus.CAPTURED],
  [TransactionStatus.CAPTURED]: [],
  [TransactionStatus.FAILED]: [],
};

@Injectable()
export class TransactionStateMachine {
  /**
   * Persists a transaction status change and matching audit event in the caller-owned DB transaction.
   * @throws InvalidStateTransitionException when the requested transition is not allowed.
   */
  async transition(
    queryRunner: QueryRunner,
    transaction: Transaction,
    toState: TransactionStatus,
    options: { reason?: string; metadata?: Record<string, unknown> } = {},
  ): Promise<Transaction> {
    const fromState = transaction.status;
    if (!VALID_TRANSITIONS[fromState].includes(toState)) {
      throw new InvalidStateTransitionException(
        fromState,
        toState,
        transaction.id,
      );
    }
    transaction.status = toState;
    await queryRunner.manager.save(Transaction, transaction);
    const event = queryRunner.manager.create(TransactionEvent, {
      transactionId: transaction.id,
      fromState,
      toState,
      reason: options.reason ?? null,
      metadata: options.metadata ?? {},
    });
    await queryRunner.manager.save(TransactionEvent, event);
    return transaction;
  }
}
