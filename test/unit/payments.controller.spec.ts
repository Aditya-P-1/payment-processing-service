import { Test } from '@nestjs/testing';
import { PaymentsController } from '../../src/modules/payments/payments.controller';
import { PaymentsService } from '../../src/modules/payments/payments.service';

describe('PaymentsController', () => {
  let controller: PaymentsController;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [PaymentsController],
      providers: [{ provide: PaymentsService, useValue: {} }],
    }).compile();

    controller = moduleRef.get<PaymentsController>(PaymentsController);
  });

  it('generates a valid idempotency key', () => {
    const result = controller.generateIdempotencyKey();
    expect(result).toEqual(
      expect.objectContaining({
        success: true,
        data: {
          idempotencyKey: expect.any(String),
        },
      }),
    );
    expect(result.data.idempotencyKey).toHaveLength(36);
  });
});
