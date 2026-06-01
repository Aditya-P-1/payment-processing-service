import { ForbiddenException, HttpException, Injectable, Logger } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import {
  BaseException,
  CardExpiredException,
  CardTokenNotFoundException,
  DuplicateIdempotencyKeyException,
  InternalPaymentException,
} from '../../common/exceptions';
import { Transaction } from '../../database/entities/transaction.entity';
import { TransactionEvent } from '../../database/entities/transaction-event.entity';
import { BankResult } from '../bank/types';
import { MockBankService } from '../bank/mock-bank.service';
import { CardsService } from '../cards/cards.service';
import { KafkaProducerService } from '../kafka/kafka-producer.service';
import { TransactionStateMachine } from '../transactions/transaction-state-machine';
import { TransactionStatus } from '../transactions/transaction-status.enum';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentResponseDto } from './dto/payment-response.dto';
import { RetryService } from './retry.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @InjectRepository(Transaction)
    private readonly transactions: Repository<Transaction>,
    private readonly cards: CardsService,
    private readonly bank: MockBankService,
    private readonly retry: RetryService,
    private readonly stateMachine: TransactionStateMachine,
  ) {}

  /** Processes a payment using tokenized card data, state transitions, and bank retry policy. */
  async processPayment(
    userId: string,
    dto: CreatePaymentDto,
    idempotencyKey: string,
    correlationId: string,
  ): Promise<PaymentResponseDto> {
    const cardToken = await this.cards.resolveToken(dto.cardToken);
    if (!cardToken || !cardToken.card) throw new CardTokenNotFoundException();
    if (cardToken.userId !== userId)
      throw new ForbiddenException('Card token does not belong to user');
    if (!cardToken.card.isActive) throw new CardTokenNotFoundException();
    if (this.isExpired(cardToken.card.expiryMonth, cardToken.card.expiryYear))
      throw new CardExpiredException();
    const pan = this.cards.decryptPan(cardToken.card, userId);
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    let transaction: Transaction | null = null;
    try {
      await queryRunner.startTransaction();
      transaction = await queryRunner.manager.save(
        Transaction,
        queryRunner.manager.create(Transaction, {
          userId,
          cardTokenId: cardToken.id,
          amount: dto.amount,
          currency: dto.currency,
          status: TransactionStatus.INITIATED,
          idempotencyKey,
          correlationId,
          description: dto.description ?? null,
        }),
      );
      await queryRunner.manager.save(
        TransactionEvent,
        queryRunner.manager.create(TransactionEvent, {
          transactionId: transaction.id,
          fromState: null,
          toState: TransactionStatus.INITIATED,
          reason: 'Payment initiated',
          metadata: {},
        }),
      );
      await this.stateMachine.transition(
        queryRunner,
        transaction,
        TransactionStatus.PROCESSING,
        { reason: 'Payment processing started' },
      );
      const result = await this.retry.executeWithRetry(
        () =>
          this.bank.charge({
            correlationId,
            amount: dto.amount,
            currency: dto.currency,
            pan,
            maskedPan: cardToken.card.maskedPan,
          }),
        {
          transaction,
          queryRunner,
          stateMachine: this.stateMachine,
          correlationId,
        },
      );
      await this.applyResult(queryRunner, transaction, result);
      await queryRunner.commitTransaction();
      return this.toResponse(transaction);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      this.logger.error(
        'Payment processing failed',
        error instanceof Error ? error.stack : undefined,
      );
      if (error instanceof QueryFailedError) {
        if (error.driverError?.code === '23505') {
          throw new DuplicateIdempotencyKeyException();
        }
      }
      if (error instanceof BaseException || error instanceof HttpException)
        throw error;
      throw new InternalPaymentException();
    } finally {
      await queryRunner.release();
    }
  }

  /** Lists user payments with pagination and optional status filtering. */
  async list(
    userId: string,
    status?: TransactionStatus,
    page = 1,
    limit = 20,
  ): Promise<{
    data: PaymentResponseDto[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const take = Math.min(limit, 100);
    const [rows, total] = await this.transactions.findAndCount({
      where: { userId, ...(status ? { status } : {}) },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * take,
      take,
    });
    return {
      data: rows.map((row) => this.toResponse(row)),
      meta: { total, page, limit: take, totalPages: Math.ceil(total / take) },
    };
  }

  /** Returns a single payment for its owning user. */
  async get(userId: string, id: string): Promise<PaymentResponseDto> {
    const transaction = await this.transactions.findOne({
      where: { id, userId },
    });
    if (!transaction) throw new CardTokenNotFoundException();
    return this.toResponse(transaction);
  }

  private async applyResult(
    queryRunner: import('typeorm').QueryRunner,
    transaction: Transaction,
    result: BankResult,
  ): Promise<void> {
    if (result.success) {
      await this.stateMachine.transition(
        queryRunner,
        transaction,
        TransactionStatus.AUTHORIZED,
        { reason: 'Bank authorized' },
      );
      transaction.authorizationCode = result.authorizationCode;
      transaction.processedAt = new Date();
      await queryRunner.manager.save(Transaction, transaction);
      await this.stateMachine.transition(
        queryRunner,
        transaction,
        TransactionStatus.CAPTURED,
        {
          reason: 'Payment captured',
          metadata: { responseTimeMs: result.responseTimeMs },
        },
      );
      return;
    }
    transaction.failureCode = result.errorCode;
    transaction.failureReason = result.errorMessage;
    transaction.processedAt = new Date();
    await queryRunner.manager.save(Transaction, transaction);
    await this.stateMachine.transition(
      queryRunner,
      transaction,
      TransactionStatus.FAILED,
      {
        reason: result.errorMessage,
        metadata: { responseTimeMs: result.responseTimeMs },
      },
    );
  }

  

  private isExpired(month: number, year: number): boolean {
    const now = new Date();
    return (
      year < now.getUTCFullYear() ||
      (year === now.getUTCFullYear() && month < now.getUTCMonth() + 1)
    );
  }

  private toResponse(transaction: Transaction): PaymentResponseDto {
    return {
      transactionId: transaction.id,
      status: transaction.status,
      amount: Number(transaction.amount),
      currency: transaction.currency,
      authorizationCode: transaction.authorizationCode,
      failureCode: transaction.failureCode,
      failureReason: transaction.failureReason,
      attemptCount: transaction.attemptCount,
      correlationId: transaction.correlationId,
      createdAt: transaction.createdAt,
    };
  }
}
