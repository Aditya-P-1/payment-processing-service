import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TransactionEvent } from '../../database/entities/transaction-event.entity';
import { Transaction } from '../../database/entities/transaction.entity';
import { BaseException } from '../../common/exceptions';
import { ErrorCode } from '../../common/constants/error-codes';

@Injectable()
export class TransactionsService {
  constructor(
    @InjectRepository(Transaction)
    private readonly transactions: Repository<Transaction>,
    @InjectRepository(TransactionEvent)
    private readonly events: Repository<TransactionEvent>,
  ) {}

  /** Returns ordered transaction audit history for the owning user. */
  async getHistory(
    userId: string,
    transactionId: string,
  ): Promise<TransactionEvent[]> {
    const transaction = await this.transactions.findOne({
      where: { id: transactionId, userId },
    });
    if (!transaction)
      throw new BaseException(
        ErrorCode.TRANSACTION_NOT_FOUND,
        'Transaction not found',
        404,
      );
    return this.events.find({
      where: { transactionId },
      order: { createdAt: 'ASC' },
    });
  }
}
