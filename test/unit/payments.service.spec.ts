import { Test } from '@nestjs/testing';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { PaymentsService } from '../../src/modules/payments/payments.service';
import { CardToken } from '../../src/database/entities/card-token.entity';
import {
  CardTokenNotFoundException,
  DuplicateIdempotencyKeyException,
} from '../../src/common/exceptions';
import { Transaction } from '../../src/database/entities/transaction.entity';
import { CardsService } from '../../src/modules/cards/cards.service';
import { MockBankService } from '../../src/modules/bank/mock-bank.service';
import { RetryService } from '../../src/modules/payments/retry.service';
import { TransactionStateMachine } from '../../src/modules/transactions/transaction-state-machine';
import { CreatePaymentDto } from '../../src/modules/payments/dto/create-payment.dto';
import { TransactionStatus } from '../../src/modules/transactions/transaction-status.enum';

type MockQueryRunner = {
  connect: jest.Mock<Promise<void>, []>;
  startTransaction: jest.Mock<void, []>;
  commitTransaction: jest.Mock<void, []>;
  rollbackTransaction: jest.Mock<void, []>;
  release: jest.Mock<void, []>;
  manager: {
    create: jest.Mock<unknown, [unknown, unknown]>;
    save: jest.Mock<Promise<unknown>, [unknown, unknown?]>;
  };
};

describe('PaymentsService', () => {
  let service: PaymentsService;
  let mockQueryRunner: MockQueryRunner;
  const transactionRepo = {} as Repository<Transaction>;
  const cards = {
    resolveToken: jest.fn<Promise<CardToken | null>, [string]>(),
    decryptPan: jest.fn<string, [unknown, string]>(),
  } as unknown as jest.Mocked<CardsService>;
  const bank = { charge: jest.fn() } as unknown as jest.Mocked<MockBankService>;
  const retry = {
    executeWithRetry: jest.fn(),
  } as unknown as jest.Mocked<RetryService>;
  const stateMachine = {
    transition: jest.fn(),
  } as unknown as jest.Mocked<TransactionStateMachine>;

  beforeEach(async () => {
    mockQueryRunner = {
      connect: jest.fn<Promise<void>, []>(),
      startTransaction: jest.fn<void, []>(),
      commitTransaction: jest.fn<void, []>(),
      rollbackTransaction: jest.fn<void, []>(),
      release: jest.fn<void, []>(),
      manager: {
        create: jest.fn((cls, dto) => dto),
        save: jest.fn().mockResolvedValue({
          id: 'tx-1',
          status: TransactionStatus.CAPTURED,
        }),
      },
    };

    const dataSource = {
      createQueryRunner: jest.fn(() => mockQueryRunner),
    } as unknown as DataSource;

    const moduleRef = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: 'DATA_SOURCE', useValue: dataSource },
      ],
    })
      .overrideProvider(PaymentsService)
      .useFactory({
        factory: () =>
          new PaymentsService(
            dataSource,
            transactionRepo,
            cards,
            bank,
            retry,
            stateMachine,
          ),
      })
      .compile();

    service = moduleRef.get<PaymentsService>(PaymentsService);
    cards.resolveToken.mockReset();
    cards.decryptPan.mockReset();
    retry.executeWithRetry.mockReset();
    stateMachine.transition.mockReset();
    mockQueryRunner.manager.save
      .mockReset()
      .mockResolvedValue({ id: 'tx-1', status: TransactionStatus.CAPTURED });
  });

  it('throws CardTokenNotFoundException when token does not exist', async () => {
    cards.resolveToken.mockResolvedValue(null);

    const paymentDto: CreatePaymentDto = {
      cardToken: 'token',
      amount: 1000,
      currency: 'USD',
    };

    await expect(
      service.processPayment(
        'user-1',
        paymentDto,
        'idempotency-key',
        'correlation-id',
      ),
    ).rejects.toBeInstanceOf(CardTokenNotFoundException);
  });

  it('throws DuplicateIdempotencyKeyException when save fails with duplicate key', async () => {
    cards.resolveToken.mockResolvedValue({
      userId: 'user-1',
      card: {
        expiryMonth: 12,
        expiryYear: 2030,
        isActive: true,
        maskedPan: '**** **** **** 1111',
      },
    } as CardToken);
    cards.decryptPan.mockReturnValue('4111111111111111');
    retry.executeWithRetry.mockResolvedValue({
      success: true,
      authorizationCode: 'AUTH_123',
      responseTimeMs: 123,
    });
    const duplicateError = new Error('duplicate') as Error & { code: string };
    duplicateError.code = '23505';
    mockQueryRunner.manager.save.mockRejectedValueOnce(
      new QueryFailedError('INSERT', [], duplicateError),
    );

    const paymentDto: CreatePaymentDto = {
      cardToken: 'token',
      amount: 1000,
      currency: 'USD',
    };

    await expect(
      service.processPayment(
        'user-1',
        paymentDto,
        'idempotency-key',
        'correlation-id',
      ),
    ).rejects.toBeInstanceOf(DuplicateIdempotencyKeyException);

    expect(mockQueryRunner.rollbackTransaction).toHaveBeenCalled();
  });
});
